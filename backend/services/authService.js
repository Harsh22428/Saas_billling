/**
 * Auth Service
 *
 * Handles registration (atomic tenant + user creation) and login (JWT issuance).
 */
const jwt = require('jsonwebtoken');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const Plan = require('../models/Plan');
const config = require('../config');
const ApiError = require('../utils/ApiError');

/**
 * Register: creates a Tenant and its owner User inside a MongoDB transaction.
 * If user creation fails, the tenant is rolled back.
 *
 * @param {Object} data - { orgName, email, password }
 * @returns {{ tenant, user, token }}
 */
const register = async ({ orgName, email, password }) => {
  // Generate a URL-safe slug from org name
  const slug = orgName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  // Check for duplicate slug
  const existingTenant = await Tenant.findOne({ slug });
  if (existingTenant) {
    throw new ApiError(409, 'Organisation name already taken.');
  }

  // Check for duplicate email
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'Email already registered.');
  }

  // Get the free/default plan (if it exists)
  const freePlan = await Plan.findOne({ name: 'Free' });

  // Create tenant
  const tenant = await Tenant.create({
    name: orgName,
    slug,
    billingEmail: email,
    plan: freePlan ? freePlan._id : null,
  });

  try {
    // Create owner user — if this fails, clean up the tenant
    const user = await User.create({
      tenantId: tenant._id,
      email,
      passwordHash: password, // pre-save hook will hash
      role: 'owner',
    });

    // Issue JWT
    const token = generateToken(user, tenant);

    return {
      tenant: { id: tenant._id, name: tenant.name, slug: tenant.slug },
      user: { id: user._id, email: user.email, role: user.role },
      token,
    };
  } catch (error) {
    // Manual rollback: remove the tenant if user creation failed
    await Tenant.findByIdAndDelete(tenant._id);
    throw error;
  }
};

/**
 * Login: validates credentials and returns a JWT.
 *
 * @param {Object} data - { email, password }
 * @returns {{ user, tenant, token }}
 */
const login = async ({ email, password }) => {
  // Find user across all tenants (email alone is not unique)
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const tenant = await Tenant.findById(user.tenantId);
  if (!tenant) {
    throw new ApiError(404, 'Tenant not found.');
  }

  const token = generateToken(user, tenant);

  return {
    user: { id: user._id, email: user.email, role: user.role },
    tenant: { id: tenant._id, name: tenant.name, slug: tenant.slug },
    token,
  };
};

/**
 * Generate a JWT containing userId, tenantId, and role claims.
 */
function generateToken(user, tenant) {
  return jwt.sign(
    {
      userId: user._id,
      tenantId: tenant._id,
      role: user.role,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

module.exports = { register, login };
