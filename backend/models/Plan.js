/**
 * Plan Model
 * Defines subscription tiers available to tenants.
 * Each plan maps to a Stripe Price object and includes usage limits.
 */
const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      unique: true,
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: 0,
    },
    interval: {
      type: String,
      enum: ['month', 'year'],
      default: 'month',
    },
    stripePriceId: {
      type: String,
      required: [true, 'Stripe Price ID is required'],
      unique: true,
    },
    limits: {
      seats: {
        type: Number,
        required: true,
        default: 5,
      },
      storageGB: {
        type: Number,
        required: true,
        default: 10,
      },
      apiCallsPerMonth: {
        type: Number,
        required: true,
        default: 1000,
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Plan', planSchema);
