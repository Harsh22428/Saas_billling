/**
 * Database Seed Script
 *
 * Creates default subscription plans in the database.
 * Run with: node utils/seed.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const config = require('../config');
const stripe = require('stripe')(config.stripe.secretKey);
const Plan = require('../models/Plan');

const plansDefinition = [
  {
    name: 'Free',
    price: 0,
    interval: 'month',
    limits: {
      seats: 3,
      storageGB: 1,
      apiCallsPerMonth: 500,
    },
  },
  {
    name: 'Starter',
    price: 29,
    interval: 'month',
    limits: {
      seats: 10,
      storageGB: 25,
      apiCallsPerMonth: 10000,
    },
  },
  {
    name: 'Professional',
    price: 99,
    interval: 'month',
    limits: {
      seats: 50,
      storageGB: 100,
      apiCallsPerMonth: 100000,
    },
  },
  {
    name: 'Enterprise',
    price: 299,
    interval: 'month',
    limits: {
      seats: 500,
      storageGB: 1000,
      apiCallsPerMonth: 1000000,
    },
  },
];

async function getOrCreateStripePrice(planDef) {
  // Free plan gets no Stripe price by default or gets a placeholder if strictly needed
  if (planDef.price === 0) {
    return 'price_free_placeholder';
  }

  try {
    // 1. Check if product exists
    const products = await stripe.products.search({
      query: `name:'${planDef.name} Plan'`,
    });
    
    let product;
    if (products.data.length > 0) {
      product = products.data[0];
    } else {
      product = await stripe.products.create({
        name: `${planDef.name} Plan`,
      });
    }

    // 2. Check if price exists for this product matching the amount
    const prices = await stripe.prices.list({
      product: product.id,
      active: true,
    });

    const amountInCents = planDef.price * 100;
    const existingPrice = prices.data.find(p => p.unit_amount === amountInCents && p.recurring?.interval === planDef.interval);

    if (existingPrice) {
      return existingPrice.id;
    }

    // 3. Create price
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: amountInCents,
      currency: 'usd',
      recurring: { interval: planDef.interval },
    });

    return price.id;
  } catch (error) {
    console.error(`Error configuring Stripe for ${planDef.name}:`, error.message);
    return `price_${planDef.name.toLowerCase()}_placeholder`;
  }
}

const seed = async () => {
  try {
    await mongoose.connect(config.mongodbUri);
    console.log('Connected to MongoDB');

    await Plan.deleteMany({});
    console.log('Cleared existing plans');

    const plansToInsert = [];

    for (const planDef of plansDefinition) {
      console.log(`Configuring ${planDef.name} plan...`);
      const stripePriceId = await getOrCreateStripePrice(planDef);
      plansToInsert.push({ ...planDef, stripePriceId });
    }

    const created = await Plan.insertMany(plansToInsert);
    console.log(`Seeded ${created.length} plans:`);
    created.forEach((p) => console.log(`  - ${p.name}: $${p.price}/${p.interval} (${p.stripePriceId})`));

    await mongoose.disconnect();
    console.log('Done.');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error.message);
    process.exit(1);
  }
};

seed();
