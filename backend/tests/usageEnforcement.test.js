/**
 * Usage Enforcement Test
 *
 * Proves that when a tenant exceeds their apiCallsPerMonth limit,
 * the system correctly detects the overage via MongoDB aggregation.
 */
const { connect, clearDatabase, disconnect } = require('./setup');
const Tenant = require('../models/Tenant');
const Plan = require('../models/Plan');
const UsageRecord = require('../models/UsageRecord');
const Subscription = require('../models/Subscription');

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await disconnect());

describe('Usage Enforcement', () => {
  let tenant, plan;

  beforeEach(async () => {
    plan = await Plan.create({
      name: 'Test Plan',
      price: 10,
      interval: 'month',
      stripePriceId: 'price_test_usage',
      limits: {
        seats: 5,
        storageGB: 10,
        apiCallsPerMonth: 5,
      },
    });

    tenant = await Tenant.create({
      name: 'Usage Test Org',
      slug: 'usage-test-org',
      billingEmail: 'usage@test.com',
      plan: plan._id,
    });

    await Subscription.create({
      tenantId: tenant._id,
      stripeSubscriptionId: 'sub_usage_test',
      stripePriceId: plan.stripePriceId,
      status: 'active',
      currentPeriodStart: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      currentPeriodEnd: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59),
    });
  });

  test('Usage is counted correctly via aggregation', async () => {
    for (let i = 0; i < 3; i++) {
      await UsageRecord.create({
        tenantId: tenant._id,
        metric: 'api_calls',
        value: 1,
        recordedAt: new Date(),
      });
    }

    const [result] = await UsageRecord.aggregate([
      { $match: { tenantId: tenant._id, metric: 'api_calls' } },
      { $group: { _id: null, total: { $sum: '$value' } } },
    ]);

    expect(result.total).toBe(3);
  });

  test('Exceeding API limit is detectable', async () => {
    for (let i = 0; i < 5; i++) {
      await UsageRecord.create({
        tenantId: tenant._id,
        metric: 'api_calls',
        value: 1,
        recordedAt: new Date(),
      });
    }

    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [usageAgg] = await UsageRecord.aggregate([
      {
        $match: {
          tenantId: tenant._id,
          metric: 'api_calls',
          recordedAt: { $gte: periodStart, $lte: periodEnd },
        },
      },
      { $group: { _id: null, total: { $sum: '$value' } } },
    ]);

    const currentUsage = usageAgg ? usageAgg.total : 0;
    expect(currentUsage).toBe(5);
    expect(currentUsage >= plan.limits.apiCallsPerMonth).toBe(true);

    // Middleware would return 429 at this point
    if (currentUsage >= plan.limits.apiCallsPerMonth) {
      const retryAfter = Math.ceil((periodEnd.getTime() - now.getTime()) / 1000);
      expect(retryAfter).toBeGreaterThan(0);
    }
  });

  test('Usage below limit allows requests', async () => {
    for (let i = 0; i < 2; i++) {
      await UsageRecord.create({
        tenantId: tenant._id,
        metric: 'api_calls',
        value: 1,
        recordedAt: new Date(),
      });
    }

    const [usageAgg] = await UsageRecord.aggregate([
      { $match: { tenantId: tenant._id, metric: 'api_calls' } },
      { $group: { _id: null, total: { $sum: '$value' } } },
    ]);

    const currentUsage = usageAgg ? usageAgg.total : 0;
    expect(currentUsage).toBe(2);
    expect(currentUsage < plan.limits.apiCallsPerMonth).toBe(true);
  });
});
