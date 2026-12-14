const Boom = require("@hapi/boom");

// Services
const visitorService = require("../visitor/visitor.service");
const conversationService = require("../conversation/conversation.service");
const messageService = require("../message/message.service");

// Repositories
const conversationRepository = require("../conversation/conversation.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./public.schema");
const widgetValidation = require("../widget/widget.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const conversationValidation = require("../conversation/conversation.validation");

// Realtime
const presence = require("../../realtime/presence");

// Helpers
const publicHelpers = require("./public.helper");
const widgetHelpers = require("../widget/widget.helper");
const visitorHelpers = require("../visitor/visitor.helper");
const conversationHelpers = require("../conversation/conversation.helper");

// Commons
const { idEquals } = require("../../common/utils/objectId");

exports.getWidgetConfig = async (publicKey, req) => {
  const { widget, website, workspace } = await widgetHelpers.resolveByPublicKey(publicKey);

  widgetHelpers.assertOriginAllowed(website, req);

  const agentsOnline = await presence.countOnlineAgents(String(workspace?._id)).catch(() => 0);

  return widgetHelpers.transformPublicWidgetConfig(widget, { website, isOnline: agentsOnline > 0, agentsOnline });
};

exports.createVisitor = async (publicKey, payload, req) => {
  const validatedPayload = joi.validate(payload, joiSchema.createVisitor);

  const { widget, website, workspace } = await widgetHelpers.resolveByPublicKey(publicKey);

  widgetHelpers.assertOriginAllowed(website, req);

  const visitorPayload = {
    ...validatedPayload,
    workspace: workspace._id,
    website: website._id,
    widget: widget._id,
  };

  const visitor = await visitorService.createVisitor(visitorPayload);

  const visitorToken = visitorHelpers.signVisitorToken({
    visitorId: visitor._id,
    workspaceId: workspace._id,
    websiteId: website._id,
    widgetId: widget._id,
    anonymousId: visitor.anonymousId,
  });

  const conversation = await conversationRepository.getConversationByVisitorIdAndWorkspaceId(visitor._id, workspace._id);

  return {
    visitorToken,
    visitor: publicHelpers.transformVisitorPayload(visitor),
    activeConversation: conversation ? await publicHelpers.transformConversationPayload(conversation) : null,
  };
};

exports.getConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createVisitor);

  await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.conversation, validatedPayload.workspace);

  return conversation;
};

exports.getMessages = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createVisitor);

  await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.conversation, validatedPayload.workspace);

  const filters = {
    workspace: validatedPayload.workspace,
    conversation: validatedPayload.conversation,
  };
  return messageService.getAllMessages(filters);
};

exports.sendMessage = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createVisitor);

  await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.conversation, validatedPayload.workspace);

  return messageService.createMessage(validatedPayload);
};

const markRead = (ctx, conversationId) => conversationService.markReadByVisitor(ctx, conversationId);

const closeConversation = (ctx, conversationId) => conversationService.closeByVisitor(ctx, conversationId);
