/**
 * Billing Controller — subscription management and usage/invoice retrieval.
 */
const billingService = require('../services/billingService');
const asyncHandler = require('../utils/asyncHandler');

exports.subscribe = asyncHandler(async (req, res) => {
  const { planId } = req.body;
  if (!planId) {
    return res.status(400).json({ success: false, error: 'planId is required.' });
  }

  const subscription = await billingService.subscribe(req.user.tenantId, planId);

  res.status(201).json({
    success: true,
    data: subscription,
  });
});

exports.changePlan = asyncHandler(async (req, res) => {
  const { planId } = req.body;
  if (!planId) {
    return res.status(400).json({ success: false, error: 'planId is required.' });
  }

  const subscription = await billingService.changePlan(req.user.tenantId, planId);

  res.status(200).json({
    success: true,
    data: subscription,
  });
});

exports.cancel = asyncHandler(async (req, res) => {
  const subscription = await billingService.cancel(req.user.tenantId);

  res.status(200).json({
    success: true,
    data: subscription,
    message: 'Subscription will be canceled at the end of the current billing period.',
  });
});

exports.getInvoices = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;

  const result = await billingService.getInvoices(req.user.tenantId, page, limit);

  res.status(200).json({
    success: true,
    data: result,
  });
});

exports.getUsage = asyncHandler(async (req, res) => {
  const result = await billingService.getUsage(req.user.tenantId);

  res.status(200).json({
    success: true,
    data: result,
  });
});

exports.getUsageReport = asyncHandler(async (req, res) => {
  const groupBy = req.query.groupBy || 'day'; // 'day' or 'week'
  const result = await billingService.getUsageReport(req.user.tenantId, groupBy);

  res.status(200).json({
    success: true,
    data: result,
  });
});
