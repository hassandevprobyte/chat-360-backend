const asyncHandler = require("express-async-handler");

// Services
const webhookSubscriptionService = require("./webhookSubscription.service");

// @desc    Get all webhook subscriptions
// @route   GET /api/v1/:slug/webhookSubscriptions/all
// @access  Private
exports.getAllWebhookSubscriptions = asyncHandler(async (req, res) => {
  const data = await webhookSubscriptionService.getAllWebhookSubscriptions(req.filters);

  res.status(200).json(data);
});

// @desc    Get webhook subscriptions with pagination
// @route   GET /api/v1/:slug/webhookSubscriptions
// @access  Private
exports.getWebhookSubscriptionsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: req.filters,
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await webhookSubscriptionService.getWebhookSubscriptionsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get webhook subscription by id
// @route   GET /api/v1/:slug/webhookSubscriptions/:id
// @access  Private
exports.getWebhookSubscriptionById = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await webhookSubscriptionService.getWebhookSubscriptionById(payload);

  res.status(200).json(data);
});

// @desc    Create a new webhook subscription
// @route   POST /api/v1/:slug/webhookSubscriptions
// @access  Private
exports.createWebhookSubscription = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    website: req.body.website,
    title: req.body.title,
    url: req.body.url,
    events: req.body.events,
    isActive: req.body.isActive,
    metadata: req.body.metadata,
  };

  const data = await webhookSubscriptionService.createWebhookSubscription(payload);

  res.status(201).json(data);
});

// @desc    Update webhook subscription
// @route   PATCH /api/v1/:slug/webhookSubscriptions/:id
// @access  Private
exports.updateWebhookSubscription = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
    title: req.body.title,
    url: req.body.url,
    events: req.body.events,
    isActive: req.body.isActive,
    metadata: req.body.metadata,
  };

  const data = await webhookSubscriptionService.updateWebhookSubscription(payload);

  res.status(200).json(data);
});

// @desc    Delete webhook subscription
// @route   DELETE /api/v1/:slug/webhookSubscriptions/:id
// @access  Private
exports.deleteWebhookSubscription = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await webhookSubscriptionService.deleteWebhookSubscription(payload);

  res.status(200).json(data);
});
