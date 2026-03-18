/**
 * User Service
 *
 * Handles user listing and invitation with seat-limit enforcement.
 */
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const ApiError = require('../utils/ApiError');

/**
 * List all users belonging to a tenant.
 */
const listUsers = async (tenantId) => {
  return User.find({ tenantId }).select('-passwordHash').sort({ createdAt: 1 });
};

/**
 * Invite a new user to the tenant.
 * Enforces seat limits based on the tenant's plan.
 *
 * @param {string} tenantId
 * @param {Object} data - { email, role, password }
 */
const invite = async (tenantId, { email, role = 'member', password }) => {
  // Get tenant with populated plan to check seat limits
  const tenant = await Tenant.findById(tenantId).populate('plan');
  if (!tenant) throw new ApiError(404, 'Tenant not found.');

  // Count current users for this tenant
  const currentUserCount = await User.countDocuments({ tenantId });

  // Enforce seat limit
  const seatLimit = tenant.plan?.limits?.seats || 0;
  if (currentUserCount >= seatLimit) {
    throw new ApiError(
      403,
      `Seat limit reached (${seatLimit}). Upgrade your plan to add more users.`
    );
  }

  // Check if user already exists in this tenant
  const existingUser = await User.findOne({ tenantId, email });
  if (existingUser) {
    throw new ApiError(409, 'User with this email already exists in this organisation.');
  }

  // Create the new user
  const user = await User.create({
    tenantId,
    email,
    passwordHash: password, // pre-save hook will hash
    role,
  });

  return user;
};

/**
 * Remove a user from the tenant.
 * Owners cannot be removed.
 */
const removeUser = async (tenantId, userId) => {
  const user = await User.findOne({ _id: userId, tenantId });
  if (!user) throw new ApiError(404, 'User not found.');

  if (user.role === 'owner') {
    throw new ApiError(403, 'Cannot remove the owner of the organisation.');
  }

  await User.deleteOne({ _id: userId, tenantId });
  return { message: 'User removed successfully.' };
};

/**
 * Change a user's role within the tenant.
 * Cannot demote the owner.
 */
const changeRole = async (tenantId, userId, newRole) => {
  const user = await User.findOne({ _id: userId, tenantId });
  if (!user) throw new ApiError(404, 'User not found.');

  if (user.role === 'owner' && newRole !== 'owner') {
    throw new ApiError(403, 'Cannot change the role of the organisation owner.');
  }

  user.role = newRole;
  await user.save();
  return user;
};

module.exports = { listUsers, invite, removeUser, changeRole };
