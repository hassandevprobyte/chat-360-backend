const asyncHandler = require("express-async-handler");

// Services
const messageService = require("./message.service");

// Scopes
const messageScope = require("./message.scope");

// @desc    Get all messages
// @route   GET /api/v1/messages/all
// @access  Private
exports.getAllMessages = asyncHandler(async (req, res) => {
  const scopeQuery = await messageScope.scope(req.context?.user, req.context?.workspace?._id);

  const filters = { ...req.filters, ...scopeQuery };

  const data = await messageService.getAllMessages(filters);

  res.status(200).json(data);
});

// @desc    Get messages with pagination
// @route   GET /api/v1/messages
// @access  Private
exports.getMessagesWithPagination = asyncHandler(async (req, res) => {
  const scopeQuery = await messageScope.scope(req.context?.user, req.context?.workspace?._id);

  const filters = { ...req.filters, ...scopeQuery };

  const payload = {
    filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await messageService.getMessagesWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get Message by id
// @route   GET /api/v1/messages/:id
// @access  Private
exports.getMessageById = asyncHandler(async (req, res) => {
  await messageScope.authorizeByScope(req.context?.user, req.context?.workspace?._id, req.params.id);

  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };
  const data = await messageService.getMessageById(payload);

  res.status(200).json(data);
});

// @desc    Create a new Message
// @route   POST /api/v1/messages
// @access  Private
exports.createMessage = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    conversation: req.body.conversation,
    senderType: req.body.senderType,
    sender: req.context?.user?._id,
    visitor: req.body.visitor,
    type: req.body.type,
    content: req.body.content,
    metadata: req.body.metadata,
  };

  const attachmentPayload = {
    attachments: req.files?.attachments,
    uploadedBy: req.context?.user?._id,
  };

  const data = await messageService.createMessage(payload, attachmentPayload);

  res.status(201).json(data);
});

// @desc    Update Message
// @route   PATCH /api/v1/messages/:id
// @access  Private
exports.updateMessage = asyncHandler(async (req, res) => {
  await messageScope.authorizeByScope(req.context?.user, req.context?.workspace?._id, req.params.id);

  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    conversation: req.body.conversation,
    senderType: req.body.senderType,
    sender: req.body.sender,
    visitor: req.body.visitor,
    type: req.body.type,
    content: req.body.content,
    deliveredAt: req.body.deliveredAt,
    readAt: req.body.readAt,
    editedAt: req.body.editedAt,
    deletedAt: req.body.deletedAt,
    metadata: req.body.metadata,
    removedAttachments: req.body.removedAttachments,
  };

  const attachmentPayload = {
    attachments: req.files?.attachments,
    uploadedBy: req.context?.user?._id,
  };

  const data = await messageService.updateMessage(payload, attachmentPayload);

  res.status(200).json(data);
});

// @desc    Delete Message
// @route   DELETE /api/v1/messages/:id
// @access  Private
exports.deleteMessage = asyncHandler(async (req, res) => {
  await messageScope.authorizeByScope(req.context?.user, req.context?.workspace?._id, req.params.id);

  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await messageService.deleteMessage(payload);

  res.status(200).json(data);
});
