const asyncHandler = require("express-async-handler");

// Services
const endpointService = require("./endpoint.service");

// @desc    Get all endpoints
// @route   GET /api/v1/:slug/endpoints/all
// @access  Private
exports.getAllEndpoints = asyncHandler(async (req, res) => {
  const data = await endpointService.getAllEndpoints(req.filters);

  res.status(200).json(data);
});

// @desc    Get endpoints with pagination
// @route   GET /api/v1/:slug/endpoints
// @access  Private
exports.getEndpointsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: req.filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await endpointService.getEndpointsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get Endpoint by id
// @route   GET /api/v1/:slug/endpoints/:id
// @access  Private
exports.getEndpointById = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await endpointService.getEndpointById(payload);

  res.status(200).json(data);
});

// @desc    Create a new Endpoint
// @route   POST /api/v1/:slug/endpoints
// @access  Private
exports.createEndpoint = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    title: req.body.title,
    url: req.body.url,
    events: req.body.events,
    isActive: req.body.isActive,
    createdBy: req.context?.user?._id,
    metadata: req.body.metadata,
  };

  const data = await endpointService.createEndpoint(payload);

  res.status(201).json(data);
});

// @desc    Update Endpoint
// @route   PATCH /api/v1/:slug/endpoints/:id
// @access  Private
exports.updateEndpoint = asyncHandler(async (req, res) => {
  const payload = {
    id: req.params.id,
    workspace: req.context?.workspace?._id,
    title: req.body.title,
    url: req.body.url,
    events: req.body.events,
    isActive: req.body.isActive,
    metadata: req.body.metadata,
  };

  const data = await endpointService.updateEndpoint(payload);

  res.status(200).json(data);
});

// @desc    Delete Endpoint
// @route   DELETE /api/v1/:slug/endpoints/:id
// @access  Private
exports.deleteEndpoint = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await endpointService.deleteEndpoint(payload);

  res.status(200).json(data);
});
