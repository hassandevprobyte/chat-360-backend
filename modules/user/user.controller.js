const asyncHandler = require("express-async-handler");

// Services
const userService = require("./user.service");

// Scope
const userScope = require("./user.scope");

// Constants
const { PLATFORM_ROLES } = require("../../common/constants");

// User has no workspace field, so the workspace filter is replaced by its members
const getFilters = async (req) => {
  const { workspace, ...filters } = req.filters;

  return { ...filters, ...(await userScope.scope(req.context?.user, req.context?.workspace?._id)) };
};

// @desc    Get all users
// @route   GET /api/v1/users/all
// @access  Private
exports.getAllUsers = asyncHandler(async (req, res) => {
  const data = await userService.getAllUsers(await getFilters(req));

  res.status(200).json(data);
});

// @desc    Get users with pagination
// @route   GET /api/v1/users
// @access  Private
exports.getUsersWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: await getFilters(req),
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await userService.getUsersWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get user by id
// @route   GET /api/v1/users/:id
// @access  Private
exports.getUserById = asyncHandler(async (req, res) => {
  await userScope.authorizeByScope(req.context?.user, req.context?.workspace?._id, req.params.id);

  const data = await userService.getUserById(req.params.id);

  res.status(200).json(data);
});

// @desc    Create a new user
// @route   POST /api/v1/users
// @access  Private
exports.createUser = asyncHandler(async (req, res) => {
  userScope.throwErrorIfNotSuperAdmin(req.context?.user);

  const payload = {
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    role: req.body.role,
    status: req.body.status,
    isActive: req.body.isActive,
  };

  const attachmentPayload = {
    avatar: req.files?.avatar,
    uploadedBy: req.context?.user?._id,
  };

  const data = await userService.createUser(payload, attachmentPayload);

  res.status(201).json(data);
});

// @desc    Update user
// @route   PATCH /api/v1/users/:id
// @access  Private
exports.updateUser = asyncHandler(async (req, res) => {
  const isSuperAdmin = req.context?.user?.role === PLATFORM_ROLES.SUPER_ADMIN;

  if (String(req.context?.user?._id) !== req.params.id) {
    userScope.throwErrorIfNotSuperAdmin(req.context?.user);
  }

  const payload = {
    id: req.params.id,
    name: req.body.name,
    email: req.body.email,
    removedAvatar: req.body.removedAvatar,
    // Everyone else changes their password through /auth/change-password, which asks for the old one
    ...(isSuperAdmin && { password: req.body.password, role: req.body.role, status: req.body.status, isActive: req.body.isActive }),
  };

  const attachmentPayload = {
    avatar: req.files?.avatar,
    uploadedBy: req.context?.user?._id,
  };

  const data = await userService.updateUser(payload, attachmentPayload);

  res.status(200).json(data);
});

// @desc    Delete user
// @route   DELETE /api/v1/users/:id
// @access  Private
exports.deleteUser = asyncHandler(async (req, res) => {
  userScope.throwErrorIfNotSuperAdmin(req.context?.user);

  const data = await userService.deleteUser(req.params.id);

  res.status(200).json(data);
});
