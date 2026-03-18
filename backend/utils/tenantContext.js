/**
 * Tenant Context using AsyncLocalStorage.
 *
 * This provides a request-scoped "ambient" context so that Mongoose
 * query middleware can automatically inject tenantId filters without
 * every query explicitly passing it.
 *
 * Flow:
 * 1. Auth middleware extracts tenantId from JWT
 * 2. Tenant isolation middleware calls tenantContext.run({ tenantId }, next)
 * 3. Mongoose query middleware calls tenantContext.getTenantId()
 *    and injects it as a filter condition
 */
const { AsyncLocalStorage } = require('async_hooks');

const asyncLocalStorage = new AsyncLocalStorage();

const tenantContext = {
  /**
   * Run a callback within a tenant context scope.
   */
  run(store, callback) {
    return asyncLocalStorage.run(store, callback);
  },

  /**
   * Get current tenant ID from context.
   * Returns null if no context is active (e.g., webhook handlers, seed scripts).
   */
  getTenantId() {
    const store = asyncLocalStorage.getStore();
    return store ? store.tenantId : null;
  },
};

module.exports = tenantContext;
