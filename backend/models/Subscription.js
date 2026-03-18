/**
 * Subscription Model
 * Tracks the Stripe subscription state for each tenant.
 * One active subscription per tenant at a time.
 */
const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    stripeSubscriptionId: {
      type: String,
      required: [true, 'Stripe Subscription ID is required'],
      unique: true,
    },
    stripePriceId: {
      type: String,
      required: [true, 'Stripe Price ID is required'],
    },
    status: {
      type: String,
      enum: ['active', 'past_due', 'canceled', 'incomplete', 'trialing', 'unpaid'],
      default: 'incomplete',
    },
    currentPeriodStart: {
      type: Date,
      required: true,
    },
    currentPeriodEnd: {
      type: Date,
      required: true,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Subscription', subscriptionSchema);
