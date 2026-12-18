const asyncHandler = require("express-async-handler");

// Services
const notificationService = require("./notification.service");

// Scopes
const notificationScope = require("./notification.scope");

// @desc    Get all notifications
// @route   GET /api/v1/notifications/all
// @access  Private
exports.getAllNotifications = asyncHandler(async (req, res) => {
  const queryScope = notificationScope.scope(req.context?.user);

  const filters = { ...req.filters, ...queryScope };

  const data = await notificationService.getAllNotifications(filters);

  res.status(200).json(data);
});

// @desc    Get notifications with pagination
// @route   GET /api/v1/notifications
// @access  Private
exports.getNotificationsWithPagination = asyncHandler(async (req, res) => {
  const queryScope = notificationScope.scope(req.context?.user);

  const filters = { ...req.filters, ...queryScope };

  const payload = {
    filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await notificationService.getNotificationsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get unread notifications count
// @route   GET /api/v1/notifications/unread-count
// @access  Private
exports.getUnreadNotificationsCount = asyncHandler(async (req, res) => {
  const payload = {
    user: req.context?.user?._id,
    workspace: req.context?.workspace?._id,
  };

  const data = await notificationService.getUnreadNotificationsCount(payload);

  res.status(200).json(data);
});

// @desc    Create a new notification
// @route   POST /api/v1/notifications
// @access  Private
exports.createNotification = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.boay.workspace,
    users: req.body.users,
    type: req.body.type,
    title: req.body.title,
    message: req.body.message,
    metadata: req.body.metadata,
  };

  const attachmentPayload = {
    attachments: req.files?.attachments,
    uploadedBy: req.context?.user?._id,
  };

  const data = await notificationService.createNotification(payload, attachmentPayload);

  res.status(201).json(data);
});

// @desc    Read notification
// @route   PATCH /api/v1/notifications/:id
// @access  Private
exports.readNotification = asyncHandler(async (req, res) => {
  await notificationScope.authorizeByScope(req.context?.user, req.params.id);

  const payload = {
    id: req.params.id,
    user: req.context?.user?._id,
  };

  const data = await notificationService.readNotification(payload);

  res.status(200).json(data);
});

// @desc    Read all notification
// @route   PATCH /api/v1/notifications/all
// @access  Private
exports.readAllNotifications = asyncHandler(async (req, res) => {
  const payload = {
    user: req.context?.user?._id,
    workspace: req.context?.workspace?._id,
  };

  const data = await notificationService.readAllNotifications(payload);

  res.status(200).json(data);
});
