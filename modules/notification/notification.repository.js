const Notification = require("./notification.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "user" }];

exports.getAllNotifications = async (filters) => {
  return Notification.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getNotificationsWithPagination = async (filters, offset, pageSize, sort) => {
  return Notification.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getNotificationsCount = async (filters) => {
  return Notification.countDocuments(filters);
};

exports.getNotificationById = async (notificationId) => {
  return Notification.findById(notificationId).populate(POPULATION_PIPELINE).lean();
};

exports.getNotificationByIdAndUserId = async (notificationId, userId) => {
  return Notification.findOne({ _id: notificationId, user: userId }).populate(POPULATION_PIPELINE).lean();
};

exports.getNotificationByIdAndWorkspaceId = async (notificationId, workspaceId) => {
  return Notification.findOne({ _id: notificationId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.createNotification = async (payload) => {
  return Notification.create(payload);
};

exports.bulkCreateNotifications = async (payload) => {
  return Notification.insertMany(payload);
};

exports.updateNotificationById = async (notificationId, payload) => {
  return Notification.findByIdAndUpdate(notificationId, payload, { returnDocument: "after" });
};

exports.bulkUpdateNotifications = async (filters, payload) => {
  return Notification.updateMany(filters, payload);
};

exports.deleteNotificationById = async (notificationId) => {
  return Notification.findByIdAndDelete(notificationId);
};
