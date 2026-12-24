const Joi = require("../../config/joi");

// Constants
const { WEBHOOK_EVENTS } = require("../../common/constants");

exports.getWebhookSubscriptionById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  website: Joi.objectId(),
  title: Joi.string().trim().lowercase().min(2).max(255),
  url: Joi.string().uri().trim().min(10).max(255),
  events: Joi.array()
    .items(Joi.string().valid(...Object.values(WEBHOOK_EVENTS)))
    .min(1)
    .max(20)
    .unique(),
  isActive: Joi.boolean(),
  metadata: Joi.object().default({}),
});

exports.createWebhookSubscription = exports.baseSchema.fork(["workspace", "website", "title", "url", "events"], (schema) => schema.required());

exports.updateWebhookSubscription = exports.baseSchema.append({ id: Joi.objectId().required() });
