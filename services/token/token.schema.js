const Joi = require("../../config/joi");

// Commons
const { TYPES } = require("../../common/constants");

exports.baseSchema = Joi.object({
  type: Joi.string().valid(...Object.values(TYPES.TOKEN)),
  key: Joi.string().trim(),
  bytes: Joi.number().min(8).max(256),
  maxAttempts: Joi.number().min(1).max(5),
  maxResendCount: Joi.number().min(0).max(3),
  expiresIn: Joi.number().min(0),
  token: Joi.string().trim(),
});

exports.createToken = exports.baseSchema
  .fork("token", (schema) => schema.strip())
  .fork(["type", "key", "bytes", "maxAttempts", "maxResendCount", "expiresIn"], (schema) => schema.required())
  .fork("bytes", (schema) => schema.default(32));

exports.resendToken = exports.baseSchema.fork(["key"], (schema) => schema.required());

exports.updateToken = exports.baseSchema.fork(["key"], (schema) => schema.required());

exports.verifyToken = exports.baseSchema.fork(["type", "token"], (schema) => schema.required());
