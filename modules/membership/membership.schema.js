const Joi = require("../../config/joi");

// Constants
const { STATUSES, WORKSPACE_ROLES } = require("../../common/constants");

exports.getMembershipById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  user: Joi.objectId(),
  role: Joi.string().valid(...Object.values(WORKSPACE_ROLES)),
  status: Joi.string().valid(...Object.values(STATUSES.MEMBERSHIP)),
  isActive: Joi.boolean(),
  invitedBy: Joi.objectId(),
  joinedAt: Joi.date(),
});

exports.createMembership = exports.baseSchema
  .fork(["workspace", "user", "role"], (schema) => schema.required())
  .fork("status", (schema) => schema.default(STATUSES.MEMBERSHIP.PENDING))
  .fork("isActive", (schema) => schema.default(true));

exports.updateMembership = exports.baseSchema.append({ id: Joi.objectId().required() });
