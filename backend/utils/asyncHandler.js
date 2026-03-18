/**
 * Async handler utility.
 * Wraps async Express route handlers to forward rejected promises
 * to Express error handling middleware, eliminating try/catch boilerplate.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
