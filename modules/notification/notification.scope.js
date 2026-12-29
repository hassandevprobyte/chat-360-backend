const Boom = require("@hapi/boom");

// Repositories
const membershipRepository = require("../membership/membership.repository");

// Validations
const notificationValidation = require("./notification.validation");

// Constants
const { MESSAGE, PLATFORM_ROLES } = require("../../common/constants");

exports.scope = (authUser) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  switch (authUser.role) {
    case PLATFORM_ROLES.SUPER_ADMIN:
      return {};

    case PLATFORM_ROLES.USER:
      return { user: authUser._id };

    default:
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};

exports.authorizeByScope = async (authUser, notificationId) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  const notification = await notificationValidation.throwErrorIfNotificationDoesNotExistInContextOfUser(notificationId, authUser?._id);

  switch (authUser.role) {
    case PLATFORM_ROLES.SUPER_ADMIN:
      return true;

    case PLATFORM_ROLES.USER:
      if (String(notification?.user?._id) === String(authUser._id)) {
        return true;
      }

    default:
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};

// Inside a workspace, only its members can be notified
exports.authorizeRecipients = async (workspaceId, users) => {
  if (!workspaceId) {
    return;
  }

  const memberships = await membershipRepository.getAllMemberships({ workspace: workspaceId });
  const memberIds = new Set(memberships.map(({ user }) => String(user?._id)));

  if (![].concat(users || []).every((user) => memberIds.has(String(user)))) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};
