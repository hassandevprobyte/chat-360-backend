const Joi = require("../../config/joi");

exports.getVisitorById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  website: Joi.objectId(),
  widget: Joi.objectId().allow(null),
  anonymousId: Joi.string().trim(),
  title: Joi.string().trim().max(120),
  email: Joi.string().trim().lowercase().email().max(254),
  phone: Joi.string().trim().max(40),
  isIdentified: Joi.boolean(),
  currentPage: Joi.string().max(512),
  referrer: Joi.string().max(512).allow(""),
  browser: Joi.string().max(40),
  operatingSystem: Joi.string().max(40),
  device: Joi.string().max(20),
  country: Joi.string().length(2).uppercase(),
  language: Joi.string().max(16),
  firstSeenAt: Joi.date(),
  lastSeenAt: Joi.date(),
  lastActiveAt: Joi.date(),
  isOnline: Joi.boolean(),
  sessionCount: Joi.number().integer().min(0),
  metadata: Joi.object(),
});

exports.createVisitor = exports.baseSchema.fork(["workspace", "website"], (schema) => schema.required()).fork("metadata", (schema) => schema.default({}));

exports.updateVisitor = exports.baseSchema.append({ id: Joi.objectId().required() }).fork("workspace", (schema) => schema.required());
