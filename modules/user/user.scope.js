const Boom = require("@hapi/boom");

// Repositories
const membershipRepository = require("../membership/membership.repository");

// Constants
const { MESSAGE, PLATFORM_ROLES } = require("../../common/constants");

// Inside a workspace: its members. Outside: everyone for a super admin, only themselves for anyone else.
exports.scope = async (authUser, workspaceId) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  if (workspaceId) {
    const memberships = await membershipRepository.getAllMemberships({ workspace: workspaceId });

    return { _id: { $in: memberships.map(({ user }) => user?._id).filter(Boolean) } };
  }

  return authUser.role === PLATFORM_ROLES.SUPER_ADMIN ? {} : { _id: authUser._id };
};

exports.authorizeByScope = async (authUser, workspaceId, userId) => {
  const { _id } = await exports.scope(authUser, workspaceId);

  if (authUser.role === PLATFORM_ROLES.SUPER_ADMIN || String(authUser._id) === String(userId)) {
    return true;
  }

  if (_id?.$in?.some((id) => String(id) === String(userId))) {
    return true;
  }

  throw Boom.forbidden(MESSAGE.error.auth.forbidden);
};

exports.throwErrorIfNotSuperAdmin = (authUser) => {
  if (authUser?.role !== PLATFORM_ROLES.SUPER_ADMIN) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};
