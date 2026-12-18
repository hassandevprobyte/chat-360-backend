const Joi = require("../../config/joi");

// Constants
const { CONVERSATION_PRIORITY, STATUSES } = require("../../common/constants");

exports.getConversationById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  website: Joi.objectId(),
  widget: Joi.objectId(),
  visitor: Joi.objectId(),
  assignedTo: Joi.objectId(),
  assignedAt: Joi.date().when("assignedTo", {
    is: Joi.exist(),
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
  assignedBy: Joi.objectId(),
  status: Joi.string().valid(...Object.values(STATUSES.CONVERSATION)),
  priority: Joi.string().valid(...Object.values(CONVERSATION_PRIORITY)),
  subject: Joi.string().trim().lowercase().max(255),
  tags: Joi.array().items(Joi.objectId()).max(10),
  lastMessage: Joi.objectId(),
  lastMessageAt: Joi.date(),
  firstResponseAt: Joi.date(),
  firstAgentReplyBy: Joi.objectId(),
  closedAt: Joi.date(),
  closedBy: Joi.objectId(),
  reopenedAt: Joi.date(),
  messageCount: Joi.number().integer().min(0),
  visitorUnreadCount: Joi.number().integer().min(0),
  agentUnreadCount: Joi.number().integer().min(0),
  visitorLastReadAt: Joi.date(),
  agentLastReadAt: Joi.date(),
  startedPage: Joi.string().uri().allow(""),
  metadata: Joi.object().unknown(true).default({}),
});

exports.createConversation = exports.baseSchema
  .fork(["workspace", "website", "widget", "visitor"], (schema) => schema.required())
  .fork("status", (schema) => schema.default(STATUSES.CONVERSATION.OPEN))
  .fork("priority", (schema) => schema.default(CONVERSATION_PRIORITY.NORMAL))
  .fork("tags", (schema) => schema.default([]))
  .fork("lastMessage", (schema) => schema.strip())
  .fork("metadata", (schema) => schema.default({}));

exports.updateConversation = exports.baseSchema.append({ id: Joi.objectId().required() });
