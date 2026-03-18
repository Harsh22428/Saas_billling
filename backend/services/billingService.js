/**
 * Billing Service
 *
 * Manages Stripe subscription lifecycle:
 * - subscribe  → create Stripe customer + subscription
 * - changePlan → upgrade/downgrade via Stripe
 * - cancel     → cancel at period end
 * - getInvoices, getUsage → read operations
 */
const stripe = require('../config/stripe');
const config = require('../config');
const Tenant = require('../models/Tenant');
const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');
const Invoice = require('../models/Invoice');
const UsageRecord = require('../models/UsageRecord');
const ApiError = require('../utils/ApiError');

/**
 * Subscribe a tenant to a plan.
 * Creates a Stripe Checkout Session to collect payment details and start the subscription.
 */
const subscribe = async (tenantId, planId) => {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw new ApiError(404, 'Tenant not found.');

  const plan = await Plan.findById(planId);
  if (!plan) throw new ApiError(404, 'Plan not found.');

  // Check for existing active subscription
  const existingSub = await Subscription.findOne({
    tenantId,
    status: { $in: ['active', 'trialing'] },
  });
  if (existingSub) {
    throw new ApiError(409, 'Tenant already has an active subscription. Use change-plan instead.');
  }

  // Create Stripe customer if needed
  let stripeCustomerId = tenant.stripeCustomerId;
  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      email: tenant.billingEmail,
      name: tenant.name,
      metadata: { tenantId: tenantId.toString() },
    });
    stripeCustomerId = customer.id;
    tenant.stripeCustomerId = stripeCustomerId;
    await tenant.save();
  }

  // Create Stripe Checkout Session
  const session = await stripe.checkout.sessions.create({
    customer: stripeCustomerId,
    payment_method_types: ['card'],
    line_items: [
      {
        price: plan.stripePriceId,
        quantity: 1,
      },
    ],
    mode: 'subscription',
    success_url: `${config.clientUrl}/settings?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${config.clientUrl}/plans`,
    metadata: {
      tenantId: tenantId.toString(),
      planId: planId.toString(),
    },
  });

  return { checkoutUrl: session.url };
};

/**
 * Change a tenant's subscription to a different plan.
 * Determines whether to use Stripe's proration or send the user to Checkout.
 */
const changePlan = async (tenantId, newPlanId) => {
  const plan = await Plan.findById(newPlanId);
  if (!plan) throw new ApiError(404, 'Plan not found.');

  const subscription = await Subscription.findOne({
    tenantId,
    status: { $in: ['active', 'trialing'] },
  });

  // If no active subscription exists (e.g. Free plan user), they need to subscribe
  if (!subscription) {
    return subscribe(tenantId, newPlanId);
  }

  const tenant = await Tenant.findById(tenantId);

  // Check if they have a payment method attached
  const paymentMethods = await stripe.paymentMethods.list({
    customer: tenant.stripeCustomerId,
    type: 'card',
  });

  // If no payment method exists, they must go through checkout to upgrade
  if (paymentMethods.data.length === 0) {
    const session = await stripe.checkout.sessions.create({
      customer: tenant.stripeCustomerId,
      payment_method_types: ['card'],
      line_items: [
        {
          price: plan.stripePriceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `${config.clientUrl}/settings?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.clientUrl}/plans`,
      metadata: {
        tenantId: tenantId.toString(),
        planId: newPlanId.toString(),
      },
    });
    return { checkoutUrl: session.url };
  }

  // Retrieve the Stripe subscription to get the item ID
  const stripeSub = await stripe.subscriptions.retrieve(subscription.stripeSubscriptionId);

  // Update subscription with new price (Stripe handles proration)
  const updatedStripeSub = await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
    items: [
      {
        id: stripeSub.items.data[0].id,
        price: plan.stripePriceId,
      },
    ],
    proration_behavior: 'create_prorations',
  });

  // Update local records
  subscription.stripePriceId = plan.stripePriceId;
  subscription.status = updatedStripeSub.status;
  subscription.currentPeriodStart = new Date(updatedStripeSub.current_period_start * 1000);
  subscription.currentPeriodEnd = new Date(updatedStripeSub.current_period_end * 1000);
  await subscription.save();

  tenant.plan = plan._id;
  await tenant.save();

  return { subscription };
};

/**
 * Cancel subscription at the end of the current billing period.
 */
const cancel = async (tenantId) => {
  const subscription = await Subscription.findOne({
    tenantId,
    status: { $in: ['active', 'trialing'] },
  });
  if (!subscription) {
    throw new ApiError(404, 'No active subscription found.');
  }

  await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
    cancel_at_period_end: true,
  });

  subscription.cancelAtPeriodEnd = true;
  await subscription.save();

  return subscription;
};

/**
 * Get paginated invoices for a tenant.
 */
const getInvoices = async (tenantId, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const [invoices, total] = await Promise.all([
    Invoice.find({ tenantId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Invoice.countDocuments({ tenantId }),
  ]);

  return {
    invoices,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  };
};

/**
 * Get current billing period usage for a tenant.
 * Uses MongoDB aggregation pipeline (not in-memory summation).
 */
const getUsage = async (tenantId) => {
  const tenant = await Tenant.findById(tenantId).populate('plan');

  // Determine billing period
  const subscription = await Subscription.findOne({
    tenantId,
    status: { $in: ['active', 'trialing'] },
  });

  const now = new Date();
  const periodStart = subscription
    ? subscription.currentPeriodStart
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = subscription
    ? subscription.currentPeriodEnd
    : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  // Aggregate usage by metric
  const usageByMetric = await UsageRecord.aggregate([
    {
      $match: {
        tenantId: tenant._id,
        recordedAt: { $gte: periodStart, $lte: periodEnd },
      },
    },
    {
      $group: {
        _id: '$metric',
        total: { $sum: '$value' },
      },
    },
  ]);

  // Daily breakdown for API calls chart
  const dailyApiCalls = await UsageRecord.aggregate([
    {
      $match: {
        tenantId: tenant._id,
        metric: 'api_calls',
        recordedAt: { $gte: periodStart, $lte: periodEnd },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$recordedAt' },
        },
        total: { $sum: '$value' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Build response
  const limits = tenant.plan ? tenant.plan.limits : { seats: 0, storageGB: 0, apiCallsPerMonth: 0 };
  const usageMap = {};
  usageByMetric.forEach((u) => {
    usageMap[u._id] = u.total;
  });

  return {
    period: { start: periodStart, end: periodEnd },
    usage: {
      api_calls: { used: usageMap.api_calls || 0, limit: limits.apiCallsPerMonth },
      storage_gb: { used: usageMap.storage_gb || 0, limit: limits.storageGB },
      seats: { used: usageMap.seats || 0, limit: limits.seats },
    },
    dailyApiCalls: dailyApiCalls.map((d) => ({ date: d._id, count: d.total })),
  };
};

/**
 * Get aggregated usage report by day or week.
 * Uses MongoDB aggregation pipeline — no in-memory summation.
 *
 * @param {string} tenantId
 * @param {string} groupBy - 'day' or 'week'
 */
const getUsageReport = async (tenantId, groupBy = 'day') => {
  const tenant = await Tenant.findById(tenantId).populate('plan');
  if (!tenant) throw new ApiError(404, 'Tenant not found.');

  // Determine billing period
  const subscription = await Subscription.findOne({
    tenantId,
    status: { $in: ['active', 'trialing', 'past_due'] },
  });

  const now = new Date();
  const periodStart = subscription
    ? subscription.currentPeriodStart
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = subscription
    ? subscription.currentPeriodEnd
    : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  // Build date grouping expression
  const dateGroup =
    groupBy === 'week'
      ? { $isoWeek: '$recordedAt' }
      : { $dateToString: { format: '%Y-%m-%d', date: '$recordedAt' } };

  const report = await UsageRecord.aggregate([
    {
      $match: {
        tenantId: tenant._id,
        recordedAt: { $gte: periodStart, $lte: periodEnd },
      },
    },
    {
      $group: {
        _id: {
          period: dateGroup,
          metric: '$metric',
        },
        total: { $sum: '$value' },
      },
    },
    {
      $group: {
        _id: '$_id.period',
        metrics: {
          $push: {
            metric: '$_id.metric',
            total: '$total',
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return {
    groupBy,
    period: { start: periodStart, end: periodEnd },
    data: report.map((r) => ({
      period: r._id,
      metrics: r.metrics.reduce((acc, m) => {
        acc[m.metric] = m.total;
        return acc;
      }, {}),
    })),
  };
};

module.exports = { subscribe, changePlan, cancel, getInvoices, getUsage, getUsageReport };
