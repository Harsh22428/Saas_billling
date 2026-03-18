/**
 * Plan Controller — returns all available subscription plans.
 */
const Plan = require('../models/Plan');
const asyncHandler = require('../utils/asyncHandler');

exports.getPlans = asyncHandler(async (_req, res) => {
  const plans = await Plan.find({}).sort({ price: 1 });

  res.status(200).json({
    success: true,
    data: plans,
  });
});
