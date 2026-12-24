const WebhookSubscription = require("./webhookSubscription.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "website" }];

exports.getAllWebhookSubscriptions = async (filters) => {
  return WebhookSubscription.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getActiveWebhookSubscriptions = (workspaceId, websiteId, event) => {
  return WebhookSubscription.find({ workspace: workspaceId, website: websiteId, events: { $in: [event] }, isActive: true }).lean();
};

exports.getWebhookSubscriptionsWithPagination = async (filters, offset, pageSize, sort) => {
  return WebhookSubscription.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getWebhookSubscriptionsCount = async (filters) => {
  return WebhookSubscription.countDocuments(filters);
};

exports.getWebhookSubscriptionById = async (webhookSubscriptionId) => {
  return WebhookSubscription.findById(webhookSubscriptionId).populate(POPULATION_PIPELINE).lean();
};

exports.getWebhookSubscriptionByIdAndWorkspaceId = async (webhookSubscriptionId, workspaceId) => {
  return WebhookSubscription.findOne({ _id: webhookSubscriptionId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getWebhookSubscriptionSecretById = (webhookSubscriptionId) => {
  return WebhookSubscription.findOne({ _id: webhookSubscriptionId }).select("+secret").lean();
};

exports.createWebhookSubscription = async (payload) => {
  return WebhookSubscription.create(payload);
};

exports.updateWebhookSubscriptionById = async (webhookSubscriptionId, payload) => {
  return WebhookSubscription.findByIdAndUpdate(webhookSubscriptionId, payload, { returnDocument: "after" });
};

exports.deleteWebhookSubscriptionById = async (webhookSubscriptionId) => {
  return WebhookSubscription.findByIdAndDelete(webhookSubscriptionId);
};
