const asyncHandler = require("express-async-handler");

// Services
const formService = require("./form.service");

// @desc    Get all forms
// @route   GET /api/v1/:slug/forms/all
// @access  Private
exports.getAllForms = asyncHandler(async (req, res) => {
  const data = await formService.getAllForms(req.filters);

  res.status(200).json(data);
});

// @desc    Get forms with pagination
// @route   GET /api/v1/:slug/forms
// @access  Private
exports.getFormsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: req.filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await formService.getFormsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get Form by id
// @route   GET /api/v1/:slug/forms/:id
// @access  Private
exports.getFormById = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await formService.getFormById(payload);

  res.status(200).json(data);
});

// @desc    Create a new Form
// @route   POST /api/v1/:slug/forms
// @access  Private
exports.createForm = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    website: req.body.website,
    fields: req.body.fields,
    isActive: req.body.isActive,
    createdBy: req.context?.user?._id,
    metadata: req.body.metadata,
  };

  const data = await formService.createForm(payload);

  res.status(201).json(data);
});

// @desc    Update Form
// @route   PATCH /api/v1/:slug/forms/:id
// @access  Private
exports.updateForm = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
    fields: req.body.fields,
    isActive: req.body.isActive,
    metadata: req.body.metadata,
  };

  const data = await formService.updateForm(payload);

  res.status(200).json(data);
});

// @desc    Delete Form
// @route   DELETE /api/v1/:slug/forms/:id
// @access  Private
exports.deleteForm = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await formService.deleteForm(payload);

  res.status(200).json(data);
});
