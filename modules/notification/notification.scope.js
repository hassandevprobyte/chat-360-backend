const Boom = require("@hapi/boom");

// Validations
const notificationValidation = require("./notification.validation");

// Constants
const { MESSAGE, PLATFORM_ROLES } = require("../../common/constants");

exports.scope = async (authUser) => {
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
