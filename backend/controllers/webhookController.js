/**
 * Webhook Controller
 *
 * Uses the raw body (required for Stripe signature verification).
 * This endpoint must NOT use JSON body parser — handled in server.js
 * by mounting this route before express.json().
 */
const webhookService = require('../services/webhookService');
const asyncHandler = require('../utils/asyncHandler');

exports.handleStripeWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['stripe-signature'];

  if (!signature) {
    return res.status(400).json({ success: false, error: 'Missing Stripe signature.' });
  }

  const result = await webhookService.processWebhook(req.body, signature);

  res.status(200).json({ received: true, ...result });
});
