const Joi = require("../../config/joi");

// Constants
const { WORKSPACE_ROLES } = require("../../common/constants");

exports.getMembershipById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  user: Joi.objectId(),
  role: Joi.string().valid(...Object.values(WORKSPACE_ROLES)),
  invitedBy: Joi.objectId(),
  joinedAt: Joi.date(),
});

exports.createMembership = exports.baseSchema.fork(["workspace", "user", "role"], (schema) => schema.required());

exports.updateMembership = exports.baseSchema.append({ id: Joi.objectId().required() }).fork(["user", "invitedBy"], (schema) => schema.strip());
