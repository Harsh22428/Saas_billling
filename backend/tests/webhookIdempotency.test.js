/**
 * Webhook Idempotency Test
 *
 * Proves that processing the same Stripe event twice results
 * in only one processed WebhookEvent record.
 */
const { connect, clearDatabase, disconnect } = require('./setup');
const WebhookEvent = require('../models/WebhookEvent');
const Invoice = require('../models/Invoice');
const Tenant = require('../models/Tenant');

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await disconnect());

describe('Webhook Idempotency', () => {
  let tenant;

  beforeEach(async () => {
    tenant = await Tenant.create({
      name: 'Test Org',
      slug: 'test-org',
      billingEmail: 'test@test.com',
      stripeCustomerId: 'cus_test123',
    });
  });

  test('Duplicate stripeEventId is rejected on insert', async () => {
    const eventData = {
      stripeEventId: 'evt_test_duplicate_001',
      type: 'invoice.paid',
      payload: { id: 'in_test_001', amount_paid: 2900 },
      processedAt: new Date(),
      status: 'processed',
    };

    await WebhookEvent.create(eventData);
    await expect(WebhookEvent.create(eventData)).rejects.toThrow();

    const count = await WebhookEvent.countDocuments({ stripeEventId: 'evt_test_duplicate_001' });
    expect(count).toBe(1);
  });

  test('Simulated webhook flow: same event processed only once', async () => {
    const stripeEventId = 'evt_test_flow_001';

    const processEvent = async (eventId) => {
      try {
        await WebhookEvent.create({
          stripeEventId: eventId,
          type: 'invoice.paid',
          payload: {
            id: 'in_test_flow',
            customer: 'cus_test123',
            amount_paid: 9900,
            currency: 'usd',
            invoice_pdf: 'https://stripe.com/invoice.pdf',
            period_start: Math.floor(Date.now() / 1000),
            period_end: Math.floor(Date.now() / 1000) + 2592000,
          },
          processedAt: new Date(),
          status: 'processed',
        });

        await Invoice.create({
          tenantId: tenant._id,
          stripeInvoiceId: 'in_test_flow',
          amount: 99,
          currency: 'usd',
          status: 'paid',
          pdfUrl: 'https://stripe.com/invoice.pdf',
          periodStart: new Date(),
          periodEnd: new Date(Date.now() + 2592000000),
        });

        return 'processed';
      } catch (err) {
        if (err.code === 11000) {
          return 'skipped_duplicate';
        }
        throw err;
      }
    };

    const result1 = await processEvent(stripeEventId);
    expect(result1).toBe('processed');

    const result2 = await processEvent(stripeEventId);
    expect(result2).toBe('skipped_duplicate');

    const eventCount = await WebhookEvent.countDocuments({});
    expect(eventCount).toBe(1);

    const invoiceCount = await Invoice.countDocuments({});
    expect(invoiceCount).toBe(1);
  });
});
