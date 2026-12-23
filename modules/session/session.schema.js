const Joi = require("../../config/joi");

exports.getSessionById = Joi.objectId().required();

exports.baseSchema = Joi.object({
  user: Joi.objectId(),
  tokenHash: Joi.string().trim(),
  expiresAt: Joi.date(),
  revokedAt: Joi.date().allow(null),
  revokedReason: Joi.string().trim().lowercase().allow(null),
  revokedBy: Joi.objectId().allow(null),
  ipAddress: Joi.string().trim().allow(null),
  userAgent: Joi.string().trim().allow(null),
  clientLabel: Joi.string().trim().allow(null),
  device: Joi.object({
    browser: Joi.object({
      name: Joi.string().trim().allow(null),
      version: Joi.string().trim().allow(null),
    }).allow(null),
    os: Joi.object({
      name: Joi.string().trim().allow(null),
      version: Joi.string().trim().allow(null),
    }).allow(null),
    type: Joi.string().trim().allow(null),
    vendor: Joi.string().trim().allow(null),
    model: Joi.string().trim().allow(null),
  }).allow(null),
  lastActiveAt: Joi.date(),
  metadata: Joi.object().default({}),
});

exports.createSession = exports.baseSchema
  .fork(["user", "tokenHash", "expiresAt"], (schema) => schema.required())
  .fork(["revokedAt", "revokedReason", "revokedBy", "lastActiveAt"], (schema) => schema.strip());

exports.updateSession = exports.baseSchema
  .fork(["user", "ipAddress", "userAgent", "device"], (schema) => schema.strip())
  .append({
    id: Joi.objectId().required(),
  })
  .fork("metadata", (schema) => schema.optional());
