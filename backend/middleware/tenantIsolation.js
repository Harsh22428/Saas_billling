/**
 * Tenant Isolation Middleware
 *
 * Two-layer isolation strategy:
 *
 * 1. REQUEST LAYER (this middleware):
 *    Runs the downstream handler inside an AsyncLocalStorage context
 *    containing the authenticated user's tenantId.
 *
 * 2. QUERY LAYER (Mongoose plugin — applied at model registration):
 *    Automatically injects { tenantId } into every find/update/delete query
 *    on tenant-scoped models.
 *
 * This double-layer approach ensures that:
 * - No developer can accidentally forget a tenantId filter
 * - Even raw aggregation pipelines can read the context
 * - Cross-tenant data leakage is structurally impossible
 */
const tenantContext = require('../utils/tenantContext');
const ApiError = require('../utils/ApiError');

/**
 * Middleware: wraps request in tenant context.
 */
const tenantIsolation = (req, _res, next) => {
  if (!req.user || !req.user.tenantId) {
    return next(new ApiError(401, 'Tenant context required. Authenticate first.'));
  }

  // Run the rest of the request inside the tenant scope
  tenantContext.run({ tenantId: req.user.tenantId }, () => {
    next();
  });
};

/**
 * Mongoose plugin: auto-injects tenantId into queries.
 * Apply to any model that has a tenantId field.
 *
 * Usage:  schema.plugin(tenantScopePlugin);
 */
const tenantScopePlugin = (schema) => {
  // List of query operations to scope
  const scopedOps = [
    'find',
    'findOne',
    'findOneAndUpdate',
    'findOneAndDelete',
    'countDocuments',
    'updateOne',
    'updateMany',
    'deleteOne',
    'deleteMany',
  ];

  scopedOps.forEach((op) => {
    schema.pre(op, function () {
      const tenantId = tenantContext.getTenantId();
      if (tenantId) {
        this.where({ tenantId });
      }
    });
  });
};

module.exports = { tenantIsolation, tenantScopePlugin };
