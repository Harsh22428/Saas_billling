/**
 * Usage Tracking Middleware
 *
 * 1. Records an api_calls UsageRecord for every authenticated request.
 * 2. Checks the tenant's current billing period usage against their plan limit.
 * 3. Returns HTTP 429 with Retry-After header if the limit is exceeded.
 *
 * Uses MongoDB aggregation pipeline (not in-memory summation) for usage
 * calculation — critical for accuracy in horizontally scaled deployments.
 */
const UsageRecord = require('../models/UsageRecord');
const Subscription = require('../models/Subscription');
const Plan = require('../models/Plan');
const Tenant = require('../models/Tenant');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const usageTracker = asyncHandler(async (req, _res, next) => {
  const { tenantId } = req.user;

  // Get the tenant's current plan limits
  const tenant = await Tenant.findById(tenantId).populate('plan');
  if (!tenant || !tenant.plan) {
    // No plan = no limits to enforce; still record usage
    await UsageRecord.create({
      tenantId,
      metric: 'api_calls',
      value: 1,
      recordedAt: new Date(),
    });
    return next();
  }

  const { apiCallsPerMonth } = tenant.plan.limits;

  // Determine current billing period
  const subscription = await Subscription.findOne({
    tenantId,
    status: { $in: ['active', 'trialing'] },
  });

  // Default period: current calendar month
  const now = new Date();
  const periodStart = subscription
    ? subscription.currentPeriodStart
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = subscription
    ? subscription.currentPeriodEnd
    : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  // Aggregate current period usage using MongoDB pipeline (no in-memory sum)
  const [usageAgg] = await UsageRecord.aggregate([
    {
      $match: {
        tenantId: tenant._id,
        metric: 'api_calls',
        recordedAt: { $gte: periodStart, $lte: periodEnd },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$value' },
      },
    },
  ]);

  const currentUsage = usageAgg ? usageAgg.total : 0;

  // Enforce limit
  if (currentUsage >= apiCallsPerMonth) {
    const retryAfter = Math.ceil((periodEnd.getTime() - now.getTime()) / 1000);
    const err = new ApiError(429, 'API call limit exceeded for the current billing period.');
    err.retryAfter = retryAfter > 0 ? retryAfter : 3600;
    return next(err);
  }

  // Record the usage event (fire and forget for speed, but awaited for correctness)
  await UsageRecord.create({
    tenantId,
    metric: 'api_calls',
    value: 1,
    recordedAt: now,
  });

  next();
});

module.exports = usageTracker;
