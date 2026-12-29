const asyncHandler = require("express-async-handler");

// Services
const workspaceService = require("./workspace.service");

// Scope
const workspaceScope = require("./workspace.scope");

// Constants
const { ACTIONS, PLATFORM_ROLES } = require("../../common/constants");

// @desc    Get all workspace
// @route   GET /api/v1/workspaces/all
// @access  Private
exports.getAllWorkspaces = asyncHandler(async (req, res) => {
  const scopeQuery = await workspaceScope.scope(req.context?.user);

  const filters = { ...req.filters, ...scopeQuery };

  const data = await workspaceService.getAllWorkspaces(filters);

  res.status(200).json(data);
});

// @desc    Get workspace with pagination
// @route   GET /api/v1/workspaces
// @access  Private
exports.getWorkspacesWithPagination = asyncHandler(async (req, res) => {
  const scopeQuery = await workspaceScope.scope(req.context?.user);

  const filters = { ...req.filters, ...scopeQuery };

  const payload = {
    filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await workspaceService.getWorkspacesWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get workspace by id
// @route   GET /api/v1/workspaces/:id
// @access  Private
exports.getWorkspaceById = asyncHandler(async (req, res) => {
  await workspaceScope.authorizeByScope(req.context?.user, req.context?.workspace?._id, ACTIONS.READ);

  const data = await workspaceService.getWorkspaceById(req?.context?.workspace?._id);

  res.status(200).json(data);
});

// @desc    Create a new workspace
// @route   POST /api/v1/workspaces
// @access  Private
exports.createWorkspace = asyncHandler(async (req, res) => {
  const payload = {
    user: req.context?.user?._id,
    title: req.body.title,
    email: req.body.email,
    website: req.body.website,
    industry: req.body.industry,
    companySize: req.body.companySize,
    description: req.body.description,
    status: req.body.status,
    settings: req.body.settings,
    createdBy: req?.context?.user?._id,
  };

  const attachmentPayload = {
    avatar: req.files?.avatar,
    uploadedBy: req.context?.user?._id,
  };

  const data = await workspaceService.createWorkspace(payload, attachmentPayload);

  res.status(201).json(data);
});

// @desc    Update workspace
// @route   PATCH /api/v1/workspaces/:id
// @access  Private
exports.updateWorkspace = asyncHandler(async (req, res) => {
  await workspaceScope.authorizeByScope(req.context?.user, req.context?.workspace?._id || req.params.id, ACTIONS.UPDATE);

  const payload = {
    id: req?.context?.workspace?._id || req.params.id,
    title: req.body.title,
    email: req.body.email,
    website: req.body.website,
    industry: req.body.industry,
    companySize: req.body.companySize,
    description: req.body.description,
    // Only a super admin can suspend or reactivate a workspace
    status: req.context?.user?.role === PLATFORM_ROLES.SUPER_ADMIN ? req.body.status : undefined,
    settings: req.body.settings,
  };

  const attachmentPayload = {
    avatar: req.files?.avatar,
    uploadedBy: req.context?.user?._id,
  };

  const data = await workspaceService.updateWorkspace(payload, attachmentPayload);

  res.status(200).json(data);
});

// @desc    Delete workspace
// @route   DELETE /api/v1/workspaces/:id
// @access  Private
exports.deleteWorkspace = asyncHandler(async (req, res) => {
  await workspaceScope.authorizeByScope(req.context?.user, req.context?.workspace?._id || req.params.id, ACTIONS.DELETE);

  const data = await workspaceService.deleteWorkspace(req?.context?.workspace?._id || req.params.id);

  res.status(200).json(data);
});
