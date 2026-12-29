const Boom = require("@hapi/boom");
const asyncHandler = require("express-async-handler");

// Services
const pulicService = require("./public.service");

// Commons
const { MESSAGE } = require("../../common/constants");
const removeUploadedFiles = require("../../common/utils/removeUploadedFiles");

// @desc    Get widget configurations
// @route   GET /api/v1/widgets/:publicKey
// @access  public
exports.getWidgetConfig = asyncHandler(async (req, res) => {
  const payload = {
    publicKey: req.params.publicKey,
    req,
  };

  const data = await pulicService.getWidgetConfig(payload);

  res.status(200).json(data);
});

// @desc    Create a new Visitor
// @route   POST /api/v1/widgets/:publicKey
// @access  public
exports.createVisitor = asyncHandler(async (req, res) => {
  const payload = {
    publicKey: req.params.publicKey,
    req,
    ...req.body,
  };

  const data = await pulicService.createVisitor(payload);

  res.status(201).json(data);
});

// @desc    Identify visitor
// @route   PATCH /api/v1/visitors/identify
// @access  public
exports.identifyVisitor = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
    title: req.body.title,
    email: req.body.email,
    phone: req.body.phone,
    metadata: req.body.metadata,
  };

  const data = await pulicService.identifyVisitor(payload);

  res.status(200).json(data);
});

// @desc    Track visitor
// @route   PATCH /api/v1/visitors/track
// @access  public
exports.trackVisitor = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
    currentPage: req.body.currentPage,
  };

  const data = await pulicService.trackVisitor(payload);

  res.status(200).json(data);
});

// @desc    Offline visitor
// @route   PATCH /api/v1/visitors/offline
// @access  public
exports.offlineVisitor = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
  };

  const data = await pulicService.offlineVisitor(payload);

  res.status(200).json(data);
});

// @desc    Start conversation
// @route   POST /api/v1/conversations/
// @access  public
exports.startConversation = asyncHandler(async (req, res) => {
  const payload = {
    req,
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
    subject: req.body.subject,
    startedPage: req.get("referer"),
    content: req.body.content,
  };

  const data = await pulicService.startConversation(payload);

  res.status(200).json(data);
});

// @desc    Get conversation by id
// @route   GET /api/v1/conversations/:id
// @access  public
exports.getConversation = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
  };

  const data = await pulicService.getConversation(payload);

  res.status(200).json(data);
});

// @desc    Get conversation messages by conversation id
// @route   GET /api/v1/conversations/:id/messages
// @access  public
exports.getMessages = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
  };

  const data = await pulicService.getMessages(payload);

  res.status(200).json(data);
});

// @desc    Send message
// @route   POST /api/v1/conversations/:id/messages
// @access  public
exports.authorizeUpload = (req, res, next) => {
  if (!req.context?.widget?.settings?.fileUploadEnabled) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  next();
};

exports.sendMessage = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
    content: req.body.content || undefined,
  };

  try {
    const data = await pulicService.sendMessage(payload, { attachments: req.files?.attachments });

    res.status(201).json(data);
  } catch (error) {
    await removeUploadedFiles({ files: req.files });
    throw error;
  }
});

// @desc    Read conversation
// @route   PATCH /api/v1/conversations/:id/read
// @access  public
exports.readConversation = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
  };

  const data = await pulicService.readConversation(payload);

  res.status(200).json(data);
});

// @desc    Close conversation
// @route   PATCH /api/v1/conversations/:id/close
// @access  public
exports.closeConversation = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    website: req.context?.website?._id,
    widget: req.context?.widget?._id,
    visitor: req.context?.visitor?._id,
  };

  const data = await pulicService.closeConversation(payload);

  res.status(200).json(data);
});
