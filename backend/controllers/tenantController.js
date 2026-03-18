/**
 * Tenant Controller — returns the current authenticated tenant's profile.
 */
const Tenant = require('../models/Tenant');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

exports.getMe = asyncHandler(async (req, res) => {
  const tenant = await Tenant.findById(req.user.tenantId).populate('plan');
  if (!tenant) throw new ApiError(404, 'Tenant not found.');

  res.status(200).json({
    success: true,
    data: tenant,
  });
});
