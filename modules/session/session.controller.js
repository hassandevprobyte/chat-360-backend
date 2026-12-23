const asyncHandler = require("express-async-handler");

// Services
const sessionService = require("./session.service");

// Scopes
const sessionScope = require("./session.scope");

// @desc    Get all sessions
// @route   GET /api/v1/sessions/all
// @access  Private
exports.getAllSessions = asyncHandler(async (req, res) => {
  const data = await sessionService.getAllSessions(req.filters);

  res.status(200).json(data);
});

// @desc    Get sessions with pagination
// @route   GET /api/v1/sessions
// @access  Private
exports.getSessionsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: req.filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await sessionService.getSessionsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get Session by id
// @route   GET /api/v1/sessions/:id
// @access  Private
exports.getSessionById = asyncHandler(async (req, res) => {
  const data = await sessionService.getSessionById(req.params.id);

  res.status(200).json(data);
});

// @desc    Create a new Session
// @route   POST /api/v1/sessions
// @access  Private
exports.createSession = asyncHandler(async (req, res) => {
  const payload = {
    user: req.body.user,
    tokenHash: req.body.tokenHash,
    expiresAt: req.body.expiresAt,
    clientLabel: req.body.clientLabel,
    metadata: req.body.metadata,
  };

  const data = await sessionService.createSession(payload, req);

  res.status(201).json(data);
});

// @desc    Update Session
// @route   PATCH /api/v1/sessions/:id
// @access  Private
exports.updateSession = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    tokenHash: req.body.tokenHash,
    expiresAt: req.body.expiresAt,
    revokedAt: req.body.revokedAt,
    revokedReason: req.body.revokedReason,
    revokedBy: req.context?.user?._id,
    clientLabel: req.body.clientLabel,
    lastActiveAt: req.body.lastActiveAt,
    metadata: req.body.metadata,
  };

  const data = await sessionService.updateSession(payload);

  res.status(200).json(data);
});

// @desc    Delete Session
// @route   DELETE /api/v1/sessions/:id
// @access  Private
exports.deleteSession = asyncHandler(async (req, res) => {
  const data = await sessionService.deleteSession(req.params.id);

  res.status(200).json(data);
});
