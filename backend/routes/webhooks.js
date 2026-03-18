/**
 * Webhook Routes
 *
 * NOTE: The Stripe webhook endpoint uses express.raw() parser,
 * NOT express.json(). This is mounted separately in server.js
 * before the global JSON parser to receive the raw body.
 */
const router = require('express').Router();
const webhookController = require('../controllers/webhookController');

router.post('/stripe', webhookController.handleStripeWebhook);

module.exports = router;
