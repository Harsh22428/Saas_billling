/**
 * WebhookEvent Model
 * Ensures idempotent Stripe webhook processing.
 * stripeEventId is unique — inserting a duplicate throws, which we catch
 * to skip reprocessing.
 */
const mongoose = require('mongoose');

const webhookEventSchema = new mongoose.Schema({
  stripeEventId: {
    type: String,
    required: [true, 'Stripe Event ID is required'],
    unique: true, // Idempotency key
  },
  type: {
    type: String,
    required: [true, 'Event type is required'],
  },
  payload: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  processedAt: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['processed', 'failed'],
    default: 'processed',
  },
});

module.exports = mongoose.model('WebhookEvent', webhookEventSchema);
