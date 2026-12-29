const Boom = require("@hapi/boom");

// Repositories
const membershipRepository = require("../membership/membership.repository");

// Validations
const workspaceValidation = require("./workspace.validation");

// Constants
const { MESSAGE, MODELS, PERMISSIONS, PLATFORM_ROLES } = require("../../common/constants");

exports.scope = async (authUser) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  switch (authUser?.role) {
    case PLATFORM_ROLES.SUPER_ADMIN:
      return {};

    case PLATFORM_ROLES.USER:
      const memberships = await membershipRepository.getMembershipsByuserId(authUser._id);
      const workspaceIds = memberships.map(({ workspace }) => workspace._id);
      return { _id: { $in: workspaceIds } };

    default:
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};

exports.authorizeByScope = async (authUser, workspaceId, action) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(workspaceId);

  switch (authUser.role) {
    case PLATFORM_ROLES.SUPER_ADMIN:
      return true;

    case PLATFORM_ROLES.USER:
      const membership = await membershipRepository.getMembershipByuserIdAndWorkspaceId(String(authUser?._id), String(workspaceId));
      if (PERMISSIONS[membership?.role]?.[MODELS.WORKSPACE]?.includes(action)) {
        return true;
      }

    default:
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};
