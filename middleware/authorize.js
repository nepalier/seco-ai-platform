/** Role-based authorization middleware. @module middleware/authorize */
'use strict';

/** Require one of the supplied normalized role slugs. */
function authorize(...roles) {
  const allowed = new Set(roles.flat().map((role) => String(role).trim().toLowerCase()));
  if (!allowed.size) throw new TypeError('At least one authorized role is required.');
  return function roleAuthorization(req, res, next) {
    const role = String(req.user?.role?.slug || '').toLowerCase();
    if (!role || !allowed.has(role)) {
      const error = new Error('You do not have permission to perform this action.');
      error.name = 'ForbiddenError';
      error.statusCode = 403;
      error.code = 'INSUFFICIENT_ROLE';
      next(error);
      return;
    }
    next();
  };
}

module.exports = { authorize };
