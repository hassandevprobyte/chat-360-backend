const Boom = require("@hapi/boom");
const asyncHandler = require("express-async-handler");

// Repositories
const membershipReposotory = require("../modules/membership/membership.repository");

// Constants
const { MESSAGE, PLATFORM_ROLES, PERMISSIONS } = require("../common/constants");

const requireWorkspaceAccess = asyncHandler(async (req, res, next) => {
  const { user, workspace } = req.context;

  if (!user || !workspace) {
    throw Boom.badRequest(MESSAGE.error.auth.forbidden);
  }

  if (user.role === PLATFORM_ROLES.SUPER_ADMIN) {
    req.context.access = {
      role: PLATFORM_ROLES.SUPER_ADMIN,
      permissions: PERMISSIONS.SUPER_ADMIN,
    };

    return next();
  }

  const membership = await membershipReposotory.getMembershipByuserIdAndWorkspaceId(String(user?._id), String(workspace?._id));
  if (membership) {
    const permissions = PERMISSIONS[membership?.role?.toUpperCase()];

    if (!permissions) {
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
    }

    req.context.access = {
      role: membership?.role,
      permissions,
    };

    return next();
  }

  throw Boom.forbidden(MESSAGE.error.auth.forbidden);
});

module.exports = requireWorkspaceAccess;
