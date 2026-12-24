const Joi = require("../../config/joi");

// Constants
const {} = require("../../common/constants");

exports.getInvitationById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  email: Joi.string().email().min(1).max(120),
  title: Joi.string().trim().lowercase().max(255),
  url: Joi.string().uri().lowercase(),
  events: Joi.array().items(),
  isActive: Joi.boolean(),
  lastDeliveredAt: Joi.date(),
  lastFailureAt: Joi.date(),
  deletedAt: Joi.date(),
  createdBy: Joi.objectId(),
  metadata: Joi.object().unknown(true).default({}),
});

exports.createInvitation = exports.baseSchema.fork(["title", "url", "events", "createdBy"], (schema) => schema.required());

exports.updateInvitation = exports.baseSchema.append({ id: Joi.objectId().required() }).fork(["workspace", "website", "deletedAt", "createdBy"], (schema) => schema.strip());
