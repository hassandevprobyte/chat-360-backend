const lodash = require("lodash");

// Repositories
const webhookSubscriptionRepository = require("./webhookSubscription.repository");

// Validators
const joi = require("../../config/joi");
const joiSchema = require("./webhookSubscription.schema");
const webhookSubscriptionValidation = require("./webhookSubscription.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const websiteValidation = require("../website/website.validation");

// Helpers
const webhookSubscriptionHelpers = require("./webhookSubscription.helper");

// Commons
const generators = require("../../common/generators");
const encryption = require("../../common/utils/encryption");
const sanitize = require("../../common/utils/sanitize");

exports.getAllWebhookSubscriptions = async (filters) => {
  return webhookSubscriptionRepository.getAllWebhookSubscriptions(filters);
};

exports.getWebhookSubscriptionsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [webhookSubscriptions, totalCount] = await Promise.all([
    webhookSubscriptionRepository.getWebhookSubscriptionsWithPagination(filters, offset, pageSize, sort),
    webhookSubscriptionRepository.getWebhookSubscriptionsCount(filters),
  ]);

  const meta = {
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    page,
    pageSize,
  };

  return { data: webhookSubscriptions, meta };
};

exports.getWebhookSubscriptionById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getWebhookSubscriptionById);

  return webhookSubscriptionValidation.throwErrorIfWebhookSubscriptionDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createWebhookSubscription = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createWebhookSubscription);

  await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
  ]);

  const secret = generators.generateRandomToken({ prefix: "webhook", bytes: 64, encoding: "base64url" });

  validatedPayload.url = sanitize.safePageUrl(validatedPayload.url);
  validatedPayload.secret = encryption.encrypt(secret);

  const webhookSubscription = await webhookSubscriptionRepository.createWebhookSubscription(validatedPayload);

  return webhookSubscriptionHelpers.transformWebhookSubscription(webhookSubscription, secret);
};

exports.updateWebhookSubscription = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateWebhookSubscription);

  const existingWebhookSubscription = await webhookSubscriptionValidation.throwErrorIfWebhookSubscriptionDoesNotExistInContextOfWorkspace(
    validatedPayload.id,
    validatedPayload.workspace,
  );

  const updatePayload = {};

  if (validatedPayload.title && validatedPayload.title !== existingWebhookSubscription?.title) {
    updatePayload.title = validatedPayload.title;
  }

  if (validatedPayload.url && validatedPayload.url !== existingWebhookSubscription?.url) {
    updatePayload.url = sanitize.safePageUrl(validatedPayload.url);
  }

  if (validatedPayload.events && !lodash.isEqual(validatedPayload.events, existingWebhookSubscription?.events)) {
    updatePayload.events = validatedPayload.events;
  }

  if (validatedPayload.isActive !== undefined && validatedPayload.isActive !== existingWebhookSubscription?.isActive) {
    updatePayload.isActive = validatedPayload.isActive;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingWebhookSubscription?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingWebhookSubscription;

  return webhookSubscriptionRepository.updateWebhookSubscriptionById(validatedPayload.id, updatePayload);
};

exports.deleteWebhookSubscription = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getWebhookSubscriptionById);

  await webhookSubscriptionValidation.throwErrorIfWebhookSubscriptionDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await webhookSubscriptionRepository.deleteWebhookSubscriptionById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
