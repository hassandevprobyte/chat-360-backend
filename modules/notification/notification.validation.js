const Boom = require("@hapi/boom");

// Repositories
const notificationRepository = require("./notification.repository");

// Constants
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfNotificationDoesNotExist = async (notificationId) => {
  const notification = await notificationRepository.getNotificationById(notificationId);

  if (!notification) {
    throw Boom.notFound(MESSAGE.error.notification.notFound);
  }

  return notification;
};

exports.throwErrorIfNotificationDoesNotExistInContextOfUser = async (notificationId, userId) => {
  const notification = await notificationRepository.getNotificationByIdAndUserId(notificationId, userId);

  if (!notification) {
    throw Boom.notFound(MESSAGE.error.notification.notFound);
  }

  return notification;
};
