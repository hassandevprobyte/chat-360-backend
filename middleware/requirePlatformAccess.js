const Boom = require("@hapi/boom");

// Constants
const { MESSAGE, PLATFORM_ROLES, PERMISSIONS } = require("../common/constants");

const requirePlatformAccess = (req, res, next) => {
  const { user } = req.context;

  if (!user) {
    throw Boom.badRequest(MESSAGE.error.auth.forbidden);
  }

  if (user.role === PLATFORM_ROLES.SUPER_ADMIN) {
    req.context.access = {
      role: PLATFORM_ROLES.SUPER_ADMIN,
      permissions: PERMISSIONS[user.role],
    };

    return next();
  }

  if (user.role === PLATFORM_ROLES.USER) {
    req.context.access = {
      role: PLATFORM_ROLES.USER,
      permissions: PERMISSIONS[user.role],
    };

    return next();
  }

  throw Boom.forbidden(MESSAGE.error.auth.forbidden);
};

module.exports = requirePlatformAccess;
