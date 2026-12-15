const Joi = require("../../config/joi");

// Constants
const { STATUSES, WORKSPACE_ROLES } = require("../../common/constants");

exports.getInvitationById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  email: Joi.string().email().min(1).max(120),
  role: Joi.string().valid(...Object.values(WORKSPACE_ROLES)),
  invitedBy: Joi.objectId(),
  status: Joi.string().valid(...Object.values(STATUSES.INVITATION)),
  expiresAt: Joi.date(),
  acceptedAt: Joi.date(),
  revokedAt: Joi.date(),
  metadata: Joi.object().unknown(true).default({}),
});

exports.createInvitation = exports.baseSchema
  .fork(["workspace", "email", "role", "invitedBy"], (schema) => schema.required())
  .fork("status", (schema) => schema.default(STATUSES.INVITATION.PENDING));

exports.updateInvitation = exports.baseSchema.append({ id: Joi.objectId().required() }).fork(["email", "role", "acceptedAt", "invitedBy", "revokedAt"], (schema) => schema.strip());

exports.acceptInvitation = Joi.object({
  token: Joi.string().max(1000).required(),
  user: Joi.objectId().required(),
});

exports.revokeInvitation = Joi.object({
  token: Joi.string().max(1000).required(),
  user: Joi.objectId().required(),
});
