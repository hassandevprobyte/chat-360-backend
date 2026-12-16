const Joi = require("../../config/joi");

// Constants
const { TYPES } = require("../../common/constants");

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  user: Joi.objectId(),
  type: Joi.string().valid(...Object.values(TYPES.NOTIFICATION)),
  title: Joi.string().trim().min(2).max(255),
  message: Joi.string().trim().max(500).allow(""),
  readAt: Joi.date(),
  metadata: Joi.object(),
});

exports.createNotification = exports.baseSchema
  .append({
    users: Joi.array().items(Joi.objectId()).unique().min(1).required(),
  })
  .fork(["user", "readAt"], (schema) => schema.strip())
  .fork(["type", "title"], (schema) => schema.required())
  .fork("workspace", (schema) => schema.default(null))
  .fork("message", (schema) => schema.default(""))
  .fork("metadata", (schema) => schema.default({}));

exports.updateNotification = exports.baseSchema.append({
  id: Joi.objectId().required(),
});

exports.readNotification = exports.baseSchema
  .append({
    id: Joi.objectId().required(),
  })
  .fork(["workspace", "type", "title", "message", "readAt", "metadata"], (schema) => schema.strip())
  .fork("user", (schema) => schema.required());

exports.readAllNotifications = exports.baseSchema
  .fork(["type", "title", "message", "readAt", "metadata"], (schema) => schema.strip())
  .fork(["user"], (schema) => schema.required());
