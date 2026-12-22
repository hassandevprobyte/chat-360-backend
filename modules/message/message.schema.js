const Joi = require("../../config/joi");

// Constants
const { TYPES } = require("../../common/constants");

exports.getMessageById = Joi.object({
  id: Joi.objectId().required(),
  workspace: Joi.objectId().required(),
  conversation: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  conversation: Joi.objectId(),
  senderType: Joi.string().valid(...Object.values(TYPES.SENDER)),
  sender: Joi.objectId().when("senderType", {
    is: Joi.valid(TYPES.SENDER.VISITOR, TYPES.SENDER.SYSTEM),
    then: Joi.forbidden(),
    otherwise: Joi.required(),
  }),
  visitor: Joi.objectId().when("senderType", {
    is: TYPES.SENDER.VISITOR,
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
  type: Joi.string().valid(...Object.values(TYPES.MESSAGE)),
  content: Joi.string().trim().min(1).max(10000),
  deliveredAt: Joi.date(),
  readAt: Joi.date(),
  editedAt: Joi.date(),
  metadata: Joi.object().unknown(true).default({}),
});

exports.createMessage = exports.baseSchema
  .fork(["workspace", "conversation", "senderType"], (schema) => schema.required())
  .fork(["deliveredAt", "readAt", "editedAt"], (schema) => schema.strip())
  .fork("type", (schema) => schema.default(TYPES.MESSAGE.TEXT))
  .fork("metadata", (schema) => schema.default({}));

exports.updateMessage = exports.baseSchema
  .append({
    id: Joi.objectId().required(),
    removedAttachments: Joi.array().items(Joi.objectId()),
  })
  .fork(["sender", "deliveredAt", "editedAt"], (schema) => schema.strip());
