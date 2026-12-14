const Boom = require("@hapi/boom");

// Services
const visitorService = require("../visitor/visitor.service");
const conversationService = require("../conversation/conversation.service");

// Repositories
const conversationRepository = require("../conversation/conversation.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./public.schema");
const widgetValidation = require("../widget/widget.validation");
const conversationValidation = require("../conversation/conversation.validation");

// Realtime
const presence = require("../../realtime/presence");

// Helpers
const publicHelpers = require("./public.helper");
const widgetHelpers = require("../widget/widget.helper");
const visitortHelpers = require("../visitor/visitor.helper");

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

  const visitorToken = visitortHelpers.signVisitorToken({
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

exports.visitorConversationPayload = async (conversation) => {
  const assignee = conversation.assignedTo ? await userRepository.findById(conversation.assignedTo) : null;
  return visitortHelpers.transformConversationForVisitor(conversation, { assignedTo: assignee });
};

exports.loadOwnConversation = async (ctx, conversationId) => {
  const conversation = await conversationRepository.findOneInWorkspace(ctx.workspace._id, requireObjectId(conversationId, "Conversation"));
  // A conversation belonging to another visitor is reported as missing.
  if (!conversation || !idEquals(conversation.visitor, ctx.visitor._id)) {
    throw new NotFoundError("Conversation not found");
  }
  return conversation;
};

exports.startConversation = async (ctx, body, req) => {
  const { workspace, website, widget, visitor } = ctx;
  if (!body.content && !(body.attachmentIds || []).length) {
    throw new BadRequestError("A first message is required to start a conversation");
  }

  if (body.visitor) {
    await visitorService.updateVisitor({ workspace: workspace?._id, visitor: visitor?._id, ...body.visitor });
  }

  const { conversation, created } = await conversationService.getOrCreateConversation({
    workspace,
    website,
    widget,
    visitor,
    startedPage: body.startedPage || (req && req.get("referer")),
    subject: body.subject,
  });

  const sent = await messageService.createVisitorMessage({ workspace, website, widget, visitor }, conversation, {
    content: body.content,
    attachmentIds: body.attachmentIds,
  });

  if (created) {
    // announceUnassignedConversation covers the queue broadcast + notifications
    // for brand-new conversations; createVisitorMessage already notified for
    // the message itself, so only the conversation-level announcement is added.
    const fresh = await conversationRepository.getConversationByIdAndWorkspaceId(conversation?._id, workspace?._id);
    await assignmentService.announceUnassignedConversation({
      workspace,
      conversation: fresh,
      website,
      visitor,
      preview: buildPreview({ content: body.content, attachments: [] }),
    });
  }

  const fresh = await conversationRepository.findOneInWorkspace(workspace._id, conversation._id);
  return {
    conversation: await exports.visitorConversationPayload(workspace._id, fresh),
    message: sent.message,
    created,
  };
};

async function getConversation(ctx, conversationId) {
  const conversation = await loadOwnConversation(ctx, conversationId);
  return visitorConversationPayload(ctx.workspace._id, conversation);
}

async function listMessages(ctx, conversationId, query) {
  const conversation = await loadOwnConversation(ctx, conversationId);
  return messageService.listMessagesForVisitor(ctx, conversation, query);
}

async function sendMessage(ctx, conversationId, body) {
  const conversation = await loadOwnConversation(ctx, conversationId);
  return messageService.createVisitorMessage(ctx, conversation, body);
}

const markRead = (ctx, conversationId) => conversationService.markReadByVisitor(ctx, conversationId);

const closeConversation = (ctx, conversationId) => conversationService.closeByVisitor(ctx, conversationId);
