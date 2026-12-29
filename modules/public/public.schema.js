const Joi = require("../../config/joi");

// Commons
const { TYPES } = require("../../common/constants");

exports.getWidgetConfig = Joi.object({
  publicKey: Joi.string().trim().length(128).hex().required(),
  req: Joi.object().unknown(true).required(),
});

exports.createVisitor = Joi.object({
  publicKey: Joi.string().trim().length(128).hex().required(),
  req: Joi.object().unknown(true).required(),
  workspace: Joi.objectId(),
  website: Joi.objectId(),
  widget: Joi.objectId(),
  anonymousId: Joi.string().trim(),
  title: Joi.string().trim().max(120),
  email: Joi.string().trim().lowercase().email().max(254),
  phone: Joi.string().trim().max(40),
  isIdentified: Joi.boolean(),
  currentPage: Joi.string().max(512),
  referrer: Joi.string().trim().max(512).allow(""),
  browser: Joi.string().trim().max(40),
  operatingSystem: Joi.string().trim().max(40),
  device: Joi.string().trim().max(20),
  country: Joi.string().trim().length(2).uppercase(),
  language: Joi.string().trim().max(16),
  firstSeenAt: Joi.date(),
  lastSeenAt: Joi.date(),
  lastActiveAt: Joi.date(),
  isOnline: Joi.boolean(),
  sessionCount: Joi.number().integer().min(0),
  metadata: Joi.object().unknown(true).default({}),
});

exports.identifyVisitor = Joi.object({
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
  title: Joi.string().trim().max(120),
  email: Joi.string().trim().lowercase().email().max(254),
  phone: Joi.string().trim().max(40),
  metadata: Joi.object().unknown(true).default({}),
});

exports.visitorDetails = Joi.object({
  title: Joi.string().trim().max(120),
  email: Joi.string().trim().lowercase().email().max(254),
  phone: Joi.string().trim().max(40),
});

exports.trackVisitor = Joi.object({
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
  currentPage: Joi.string().max(512),
});

exports.offlineVisitor = Joi.object({
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
});

exports.startConversation = Joi.object({
  req: Joi.object().unknown(true).required(),
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
  subject: Joi.string().trim().lowercase().max(255),
  startedPage: Joi.string().uri().max(512),
  content: Joi.string().trim().max(10000),
});

exports.getConversation = Joi.object({
  id: Joi.objectId().required(),
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
});

exports.getMessages = Joi.object({
  id: Joi.objectId().required(),
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
});

exports.sendMessage = Joi.object({
  id: Joi.objectId().required(),
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
  content: Joi.string().trim().max(10000),
});

exports.readConversation = Joi.object({
  id: Joi.objectId().required(),
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
});

exports.closeConversation = Joi.object({
  id: Joi.objectId().required(),
  workspace: Joi.objectId().required(),
  website: Joi.objectId().required(),
  widget: Joi.objectId().required(),
  visitor: Joi.objectId().required(),
});
