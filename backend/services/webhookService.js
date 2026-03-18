/**
 * Webhook Service
 *
 * Processes Stripe webhook events idempotently.
 *
 * Idempotency strategy:
 * 1. Attempt to insert a WebhookEvent with the stripeEventId.
 * 2. If a duplicate key error (11000) occurs, the event was already processed → skip.
 * 3. This is safe even under concurrent requests because MongoDB's unique index
 *    guarantees only one insert succeeds.
 */
const stripe = require('../config/stripe');
const config = require('../config');
const WebhookEvent = require('../models/WebhookEvent');
const Subscription = require('../models/Subscription');
const Invoice = require('../models/Invoice');
const Tenant = require('../models/Tenant');
const Plan = require('../models/Plan');
const ApiError = require('../utils/ApiError');

/**
 * Verify and process a Stripe webhook event.
 *
 * @param {Buffer} rawBody  - The raw request body (needed for signature verification)
 * @param {string} signature - The Stripe-Signature header value
 */
const processWebhook = async (rawBody, signature) => {
  // 1. Verify signature
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, config.stripe.webhookSecret);
  } catch (err) {
    throw new ApiError(400, `Webhook signature verification failed: ${err.message}`);
  }

  // 2. Idempotency check: try to insert the event
  try {
    await WebhookEvent.create({
      stripeEventId: event.id,
      type: event.type,
      payload: event.data.object,
      processedAt: new Date(),
      status: 'processed',
    });
  } catch (err) {
    if (err.code === 11000) {
      // Duplicate event — already processed, skip silently
      console.log(`Webhook event ${event.id} already processed. Skipping.`);
      return { duplicate: true, eventId: event.id };
    }
    throw err;
  }

  // 3. Handle event by type
  try {
    switch (event.type) {
      case 'invoice.paid':
        await handleInvoicePaid(event.data.object);
        break;

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event.data.object);
        break;

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;

      case 'customer.created':
      case 'product.created':
      case 'product.updated':
      case 'plan.created':
      case 'price.created':
      case 'plan.updated':
      case 'price.updated':
      case 'customer.subscription.created':
        // Silently ignore known events that we don't need to process
        break;

      default:
        console.log(`Unhandled webhook event type: ${event.type}`);
    }

    return { duplicate: false, eventId: event.id, type: event.type };
  } catch (err) {
    // Mark event as failed
    await WebhookEvent.updateOne(
      { stripeEventId: event.id },
      { status: 'failed' }
    );
    throw err;
  }
};

/**
 * Handle invoice.paid — create/update local Invoice record.
 */
async function handleInvoicePaid(invoiceData) {
  const tenantId = await getTenantIdFromCustomer(invoiceData.customer);
  if (!tenantId) return;

  await Invoice.findOneAndUpdate(
    { stripeInvoiceId: invoiceData.id },
    {
      tenantId,
      stripeInvoiceId: invoiceData.id,
      amount: invoiceData.amount_paid / 100, // Convert from cents
      currency: invoiceData.currency,
      status: 'paid',
      pdfUrl: invoiceData.invoice_pdf || null,
      periodStart: new Date(invoiceData.period_start * 1000),
      periodEnd: new Date(invoiceData.period_end * 1000),
    },
    { upsert: true, new: true }
  );
}

/**
 * Handle invoice.payment_failed
 * - Mark subscription as past_due
 * - Downgrade tenant to Free plan (blocks new invites via lower seat limit,
 *   caps usage via lower apiCallsPerMonth — as required by spec)
 */
async function handleInvoicePaymentFailed(invoiceData) {
  const tenantId = await getTenantIdFromCustomer(invoiceData.customer);
  if (!tenantId) return;

  // Update invoice status
  await Invoice.findOneAndUpdate(
    { stripeInvoiceId: invoiceData.id },
    {
      tenantId,
      stripeInvoiceId: invoiceData.id,
      amount: invoiceData.amount_due / 100,
      currency: invoiceData.currency,
      status: 'open',
      pdfUrl: invoiceData.invoice_pdf || null,
      periodStart: new Date(invoiceData.period_start * 1000),
      periodEnd: new Date(invoiceData.period_end * 1000),
    },
    { upsert: true, new: true }
  );

  // Mark subscription as past_due
  if (invoiceData.subscription) {
    await Subscription.updateOne(
      { stripeSubscriptionId: invoiceData.subscription },
      { status: 'past_due' }
    );
  }

  // Downgrade tenant to Free plan to block invites and cap usage
  const freePlan = await Plan.findOne({ name: 'Free' });
  if (freePlan) {
    await Tenant.updateOne({ _id: tenantId }, { plan: freePlan._id });
  }
}

/**
 * Handle customer.subscription.updated — sync subscription state.
 */
async function handleSubscriptionUpdated(subData) {
  const tenantId = await getTenantIdFromCustomer(subData.customer);
  if (!tenantId) return;

  await Subscription.findOneAndUpdate(
    { stripeSubscriptionId: subData.id },
    {
      tenantId,
      status: subData.status,
      stripePriceId: subData.items.data[0]?.price.id,
      currentPeriodStart: new Date(subData.current_period_start * 1000),
      currentPeriodEnd: new Date(subData.current_period_end * 1000),
      cancelAtPeriodEnd: subData.cancel_at_period_end,
    },
    { upsert: true, new: true }
  );

  // Sync tenant's plan based on new price
  if (subData.items.data[0]?.price.id) {
    const plan = await Plan.findOne({ stripePriceId: subData.items.data[0].price.id });
    if (plan) {
      await Tenant.updateOne({ _id: tenantId }, { plan: plan._id });
    }
  }
}

/**
 * Handle customer.subscription.deleted — mark subscription canceled.
 */
async function handleSubscriptionDeleted(subData) {
  await Subscription.updateOne(
    { stripeSubscriptionId: subData.id },
    { status: 'canceled', cancelAtPeriodEnd: false }
  );

  // Optionally revert tenant to free plan
  const tenantId = await getTenantIdFromCustomer(subData.customer);
  if (tenantId) {
    const freePlan = await Plan.findOne({ name: 'Free' });
    if (freePlan) {
      await Tenant.updateOne({ _id: tenantId }, { plan: freePlan._id });
    }
  }
}

/**
 * Helper: resolve tenantId from Stripe customer ID.
 */
async function getTenantIdFromCustomer(stripeCustomerId) {
  const tenant = await Tenant.findOne({ stripeCustomerId });
  return tenant ? tenant._id : null;
}

module.exports = { processWebhook };
