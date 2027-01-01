const Joi = require("../../config/joi");

// Constants
const { STATUSES, PLATFORM_ROLES } = require("../../common/constants");

exports.getUserById = Joi.string().required();

exports.baseSchema = Joi.object({
  name: Joi.string().lowercase().trim().min(2).max(255),
  email: Joi.string().email().lowercase().trim().min(2).max(255),
  password: Joi.string().min(8).max(72).empty(""),
  role: Joi.string().valid(...Object.values(PLATFORM_ROLES)),
  status: Joi.string().valid(...Object.values(STATUSES.USER)),
  isActive: Joi.boolean(),
  isEmailVerified: Joi.boolean(),
});

exports.createUser = exports.baseSchema
  .fork(["name", "email"], (schema) => schema.required())
  .fork("password", (schema) => schema.default("Abcd1234"))
  .fork("status", (schema) => schema.default(STATUSES.USER.ACTIVE))
  .fork("isActive", (schema) => schema.default(true))
  .fork("isEmailVerified", (schema) => schema.default(false));

exports.updateUser = exports.baseSchema.append({ id: Joi.objectId().required(), removedAvatar: Joi.array().items(Joi.objectId()).max(1) });
