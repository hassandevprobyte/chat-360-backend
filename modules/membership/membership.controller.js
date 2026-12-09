const asyncHandler = require("express-async-handler");

// Services
const membershipService = require("./membership.service");

// @desc    Get all memberships
// @route   GET /api/v1/memberships/all
// @access  Private
exports.getAllMemberships = asyncHandler(async (req, res) => {
  const filters = { ...req.filters, workspace: req.context?.workspace?._id };

  const data = await membershipService.getAllMemberships(filters);

  res.status(200).json(data);
});

// @desc    Get memberships with pagination
// @route   GET /api/v1/memberships
// @access  Private
exports.getMembershipsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: { ...req.filters, workspace: req.context?.workspace?._id },
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await membershipService.getMembershipsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get Membership by id
// @route   GET /api/v1/memberships/:id
// @access  Private
exports.getMembershipById = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await membershipService.getMembershipById(payload);

  res.status(200).json(data);
});

// @desc    Create a new Membership
// @route   POST /api/v1/memberships
// @access  Private
exports.createMembership = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    user: req.body.user,
    role: req.body.role,
    status: req.body.status,
    isActive: req.body.isActive,
    invitedBy: req.context?.user?._id,
    joinedAt: req.body.joinedAt,
  };

  const data = await membershipService.createMembership(payload);

  res.status(201).json(data);
});

// @desc    Update Membership
// @route   PATCH /api/v1/memberships/:id
// @access  Private
exports.updateMembership = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
    user: req.body.user,
    role: req.body.role,
    status: req.body.status,
    isActive: req.body.isActive,
    invitedBy: req.context?.user?._id,
    joinedAt: req.body.joinedAt,
  };

  const data = await membershipService.updateMembership(payload);

  res.status(200).json(data);
});

// @desc    Delete Membership
// @route   DELETE /api/v1/memberships/:id
// @access  Private
exports.deleteMembership = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await membershipService.deleteMembership(payload);

  res.status(200).json(data);
});
