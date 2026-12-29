const asyncHandler = require("express-async-handler");

// Services
const invitationService = require("./invitation.service");

// @desc    Get all invitations
// @route   GET /api/v1/:slug/invitations/all
// @access  Private
exports.getAllInvitations = asyncHandler(async (req, res) => {
  const data = await invitationService.getAllInvitations(req.filters);

  res.status(200).json(data);
});

// @desc    Get invitations with pagination
// @route   GET /api/v1/:slug/invitations
// @access  Private
exports.getInvitationsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: req.filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await invitationService.getInvitationsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get Invitation by id
// @route   GET /api/v1/:slug/invitations/:id
// @access  Private
exports.getInvitationById = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await invitationService.getInvitationById(payload);

  res.status(200).json(data);
});

// @desc    Create a new Invitation
// @route   POST /api/v1/:slug/invitations
// @access  Private
exports.createInvitation = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    email: req.body.email,
    role: req.body.role,
    invitedBy: req.context?.user?._id,
    status: req.body.status,
    acceptedAt: req.body.acceptedAt,
    metadata: req.body.metadata,
  };

  const data = await invitationService.createInvitation(payload);

  res.status(201).json(data);
});

// @desc    Accept Invitation
// @route   PATCH /api/v1/:slug/invitations/accept
// @access  Private
exports.acceptInvitation = asyncHandler(async (req, res) => {
  const payload = {
    // The dashboard sends the token in the address
    token: req.body?.token || req.query.token,
    user: req.context?.user?._id,
  };

  const data = await invitationService.acceptInvitation(payload);

  res.status(200).json(data);
});

// @desc    Revoke Invitation
// @route   PATCH /api/v1/:slug/invitations/revoke
// @access  Private
exports.revokeInvitation = asyncHandler(async (req, res) => {
  const payload = {
    // The dashboard sends the token in the address
    token: req.body?.token || req.query.token,
    user: req.context?.user?._id,
  };

  const data = await invitationService.revokeInvitation(payload);

  res.status(200).json(data);
});

// @desc    Update Invitation
// @route   PATCH /api/v1/:slug/invitations/:id
// @access  Private
exports.updateInvitation = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
    status: req.body.status,
    expiresAt: req.body.expiresAt,
    metadata: req.body.metadata,
  };

  const data = await invitationService.updateInvitation(payload);

  res.status(200).json(data);
});

// @desc    Delete Invitation
// @route   DELETE /api/v1/:slug/invitations/:id
// @access  Private
exports.deleteInvitation = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await invitationService.deleteInvitation(payload);

  res.status(200).json(data);
});
