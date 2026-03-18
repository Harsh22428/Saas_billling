/**
 * Stripe Subscription Flow Test
 *
 * Mocks the Stripe SDK to test subscribe → change → cancel flow.
 */
const { connect, clearDatabase, disconnect } = require('./setup');
const Tenant = require('../models/Tenant');
const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');
const Invoice = require('../models/Invoice');

// Mock Stripe SDK
jest.mock('../config/stripe', () => ({
  customers: {
    create: jest.fn().mockResolvedValue({
      id: 'cus_mock_123',
      email: 'test@test.com',
    }),
  },
  subscriptions: {
    create: jest.fn().mockResolvedValue({
      id: 'sub_mock_123',
      status: 'active',
      current_period_start: Math.floor(Date.now() / 1000),
      current_period_end: Math.floor(Date.now() / 1000) + 2592000,
      items: {
        data: [{ id: 'si_mock', price: { id: 'price_test_sub' } }],
      },
    }),
    retrieve: jest.fn().mockResolvedValue({
      id: 'sub_mock_123',
      items: {
        data: [{ id: 'si_mock', price: { id: 'price_test_sub' } }],
      },
    }),
    update: jest.fn().mockImplementation((_id, params) => {
      if (params.cancel_at_period_end) {
        return Promise.resolve({ id: 'sub_mock_123', cancel_at_period_end: true });
      }
      return Promise.resolve({
        id: 'sub_mock_123',
        status: 'active',
        current_period_start: Math.floor(Date.now() / 1000),
        current_period_end: Math.floor(Date.now() / 1000) + 2592000,
        items: {
          data: [{ id: 'si_mock', price: { id: params.items[0].price } }],
        },
      });
    }),
  },
}));

const billingService = require('../services/billingService');

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await disconnect());

describe('Stripe Subscription Flow', () => {
  let tenant, starterPlan, proPlan;

  beforeEach(async () => {
    starterPlan = await Plan.create({
      name: 'Starter',
      price: 29,
      interval: 'month',
      stripePriceId: 'price_test_sub',
      limits: { seats: 10, storageGB: 25, apiCallsPerMonth: 10000 },
    });

    proPlan = await Plan.create({
      name: 'Professional',
      price: 99,
      interval: 'month',
      stripePriceId: 'price_test_pro',
      limits: { seats: 50, storageGB: 100, apiCallsPerMonth: 100000 },
    });

    tenant = await Tenant.create({
      name: 'Sub Test Org',
      slug: 'sub-test-org',
      billingEmail: 'sub@test.com',
    });
  });

  test('Subscribe creates Stripe customer and subscription', async () => {
    const subscription = await billingService.subscribe(tenant._id, starterPlan._id);

    expect(subscription.tenantId.toString()).toBe(tenant._id.toString());
    expect(subscription.stripeSubscriptionId).toBe('sub_mock_123');
    expect(subscription.status).toBe('active');

    const updatedTenant = await Tenant.findById(tenant._id);
    expect(updatedTenant.stripeCustomerId).toBe('cus_mock_123');
    expect(updatedTenant.plan.toString()).toBe(starterPlan._id.toString());
  });

  test('Duplicate subscribe is rejected', async () => {
    await billingService.subscribe(tenant._id, starterPlan._id);
    await expect(billingService.subscribe(tenant._id, starterPlan._id)).rejects.toThrow(
      'already has an active subscription'
    );
  });

  test('Change plan updates subscription', async () => {
    await billingService.subscribe(tenant._id, starterPlan._id);
    const updated = await billingService.changePlan(tenant._id, proPlan._id);

    expect(updated.stripePriceId).toBe('price_test_pro');
    const updatedTenant = await Tenant.findById(tenant._id);
    expect(updatedTenant.plan.toString()).toBe(proPlan._id.toString());
  });

  test('Cancel sets cancelAtPeriodEnd', async () => {
    await billingService.subscribe(tenant._id, starterPlan._id);
    const canceled = await billingService.cancel(tenant._id);
    expect(canceled.cancelAtPeriodEnd).toBe(true);
  });

  test('Webhook creates invoice record (simulated)', async () => {
    const invoice = await Invoice.create({
      tenantId: tenant._id,
      stripeInvoiceId: 'in_mock_001',
      amount: 29,
      currency: 'usd',
      status: 'paid',
      pdfUrl: 'https://stripe.com/mock-invoice.pdf',
      periodStart: new Date(),
      periodEnd: new Date(Date.now() + 2592000000),
    });

    expect(invoice.stripeInvoiceId).toBe('in_mock_001');
    expect(invoice.amount).toBe(29);
    expect(invoice.status).toBe('paid');
  });

  test('Get usage returns aggregated data', async () => {
    tenant.plan = starterPlan._id;
    await tenant.save();

    const usage = await billingService.getUsage(tenant._id);
    expect(usage).toHaveProperty('period');
    expect(usage).toHaveProperty('usage');
    expect(usage.usage.api_calls).toHaveProperty('used');
    expect(usage.usage.api_calls).toHaveProperty('limit');
    expect(usage.usage.api_calls.limit).toBe(10000);
  });
});
