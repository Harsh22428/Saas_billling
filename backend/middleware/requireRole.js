/**
 * Role-Based Access Control Middleware.
 *
 * Factory function that returns middleware checking if the
 * authenticated user has one of the allowed roles.
 *
 * Usage:
 *   router.post('/invite', auth, requireRole('owner', 'admin'), inviteUser);
 */
const ApiError = require('../utils/ApiError');

const requireRole = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, `Access denied. Required roles: ${allowedRoles.join(', ')}`)
      );
    }

    next();
  };
};

module.exports = requireRole;
