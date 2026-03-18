/**
 * Stripe SDK singleton.
 * Imported wherever Stripe API calls are needed.
 */
const Stripe = require('stripe');
const config = require('./index');

const stripe = new Stripe(config.stripe.secretKey, {
  apiVersion: '2024-06-20',
});

module.exports = stripe;
