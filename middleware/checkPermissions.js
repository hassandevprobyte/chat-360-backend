const Boom = require("@hapi/boom");

// Constants
const { MESSAGE, PERMISSIONS, PLATFORM_ROLES, METHOD_TO_ACTION } = require("../common/constants");

const checkPermissions = (resource) => (req, res, next) => {
  const { user, access } = req.context;

  if (!user || !access) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  if (user.role === PLATFORM_ROLES.SUPER_ADMIN) {
    return next();
  }

  const action = METHOD_TO_ACTION[req.method];

  if (!action) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  const permissions = PERMISSIONS[access.role]?.[resource] || [];

  if (permissions.includes(action)) {
    return next();
  }

  throw Boom.forbidden(MESSAGE.error.auth.forbidden);
};

module.exports = checkPermissions;
