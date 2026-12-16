const lodash = require("lodash");

// Repositories
const notificationRepository = require("./notification.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./notification.schema");
const notificationValidation = require("./notification.validation");
const userValidation = require("../user/user.validation");
const workspaceValidation = require("../workspace/workspace.validation");

// Realtime
const emitters = require("../../realtime/emitters");

// Commons
const { MODELS, TYPES, SOCKET_EVENTS } = require("../../common/constants");
const removeUploadedFiles = require("../../common/utils/removeUploadedFiles");
const validators = require("../../common/validators");

exports.getAllNotifications = async (filters) => {
  return notificationRepository.getAllNotifications(filters);
};

exports.getNotificationsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [notifications, totalCount] = await Promise.all([
    notificationRepository.getNotificationsWithPagination(filters, offset, pageSize, sort),
    notificationRepository.getNotificationsCount(filters),
  ]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: notifications, meta };
};

exports.getUnreadNotificationsCount = async (filters) => {
  return notificationRepository.getNotificationsCount({ ...filters, readAt: null });
};

exports.createNotification = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createNotification);

  await userValidation.throwErrorIfAnyUserDoesNotExist(validatedPayload.users);

  if (validatedPayload.workspace) {
    await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  }

  const bulkNotificationPayload = (validatedPayload.users || []).map((user) => ({
    workspace: validatedPayload.workspace,
    user,
    type: validatedPayload.type,
    title: validatedPayload.title,
    message: validatedPayload.message,
    metadata: validatedPayload.metadata,
  }));

  const notifications = await notificationRepository.bulkCreateNotifications(bulkNotificationPayload);

  notifications.forEach((notification) => {
    emitters.toUser(notification.user, SOCKET_EVENTS.NOTIFICATION_CREATED, notification);
  });

  return notifications;
};

exports.readNotification = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.readNotification);

  const [user, notification] = await Promise.all([
    userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user),
    notificationValidation.throwErrorIfNotificationDoesNotExistInContextOfUser(validatedPayload.id, validatedPayload.user),
  ]);

  if (notification.readAt) {
    return notification;
  }

  const updatePayload = { readAt: new Date() };

  return notificationRepository.updateNotificationById(validatedPayload.id, updatePayload);
};

exports.readAllNotifications = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.readAllNotifications);

  await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user);

  if (validatedPayload.workspace) {
    await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  }

  const updatePayload = { readAt: new Date() };

  return notificationRepository.bulkUpdateNotifications(validatedPayload, updatePayload);
};
