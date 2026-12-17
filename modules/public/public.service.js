const lodash = require("lodash");

// Services
const visitorService = require("../visitor/visitor.service");
const messageService = require("../message/message.service");

// Caches
const widgetCache = require("../widget/widget.cache");

// Repositories
const conversationRepository = require("../conversation/conversation.repository");
const messageRepository = require("../message/message.repository");
const visitorRepository = require("../visitor/visitor.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./public.schema");
const websiteValidation = require("../website/website.validation");
const widgetValidation = require("../widget/widget.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const visitorValidation = require("../visitor/visitor.validation");
const conversationValidation = require("../conversation/conversation.validation");

// Realtime
const presence = require("../../realtime/presence");
const emitters = require("../../realtime/emitters");

// Helpers
const publicHelpers = require("./public.helper");
const widgetHelpers = require("../widget/widget.helper");
const visitorHelpers = require("../visitor/visitor.helper");

// Commons
const sanitize = require("../../common/utils/sanitize");
const { TYPES, SOCKET_EVENTS, STATUSES } = require("../../common/constants");

// Widget
exports.getWidgetConfig = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getWidgetConfig);

  const cachedWidget = await widgetCache.getWidgetCache(validatedPayload.publicKey);

  const { widget, website, workspace } = await widgetHelpers.resolveByPublicKey(validatedPayload.publicKey);

  if (!cachedWidget) {
    const cachePayload = { widget, website, workspace };

    await widgetCache.setWidgetCache(validatedPayload.publicKey, cachePayload);
  }

  await widgetHelpers.assertOriginAllowed(website, validatedPayload.req);

  const agentsOnline = await presence.countOnlineAgents(String(widget.workspace?._id)).catch(() => 0);

  const widgetPublicConfig = widgetHelpers.transformPublicWidgetConfig(widget, { website, isOnline: agentsOnline > 0, agentsOnline });

  return {
    success: true,
    message: "[Chat360] Widget configuration fetched successfully",
    data: widgetPublicConfig,
  };
};

// Visitor
exports.createVisitor = async (payload) => {
  const { publicKey, req, ...validatedPayload } = joi.validate(payload, joiSchema.createVisitor);

  const { widget, website, workspace } = await widgetHelpers.resolveByPublicKey(publicKey);

  widgetHelpers.assertOriginAllowed(website, req);

  const visitorPayload = {
    ...validatedPayload,
    workspace: workspace?._id,
    website: website?._id,
    widget: widget?._id,
  };

  const visitor = await visitorService.createVisitor(visitorPayload, req);

  const visitorToken = visitorHelpers.signVisitorToken({
    visitorId: visitor?._id,
    workspaceId: workspace?._id,
    websiteId: website?._id,
    widgetId: widget?._id,
    anonymousId: visitor?.anonymousId,
  });

  const conversation = await conversationRepository.getConversationByVisitorIdAndWorkspaceId(visitor?._id, workspace?._id);

  return {
    success: true,
    message: "[Chat360] Visitor initialized successfully",
    data: {
      visitor: publicHelpers.transformVisitorPayload(visitor),
      activeConversation: conversation ? await publicHelpers.transformConversationPayload(conversation) : null,
      visitorToken,
    },
  };
};

exports.identifyVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.identifyVisitor);

  const [workspace, website, widget, existingVisitor] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  const updatePayload = { isIdentified: true, lastActiveAt: new Date() };

  if (validatedPayload.title && validatedPayload.title !== existingVisitor?.title) {
    updatePayload.title = cleanText(validatedPayload.title, { maxLength: 120 });
  }

  if (validatedPayload.email && validatedPayload.email !== existingVisitor?.email) {
    updatePayload.email = validatedPayload.email;
  }

  if (validatedPayload.phone && validatedPayload.phone !== existingVisitor?.phone) {
    updatePayload.phone = cleanText(validatedPayload.phone, { maxLength: 40 });
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingVisitor?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  const visitor = await visitorRepository.updateVisitorById(String(existingVisitor?._id), updatePayload);

  emitters.toWorkspace(String(workspace._id), SOCKET_EVENTS.VISITOR_UPDATED, {
    visitorId: String(visitor._id),
    name: visitor.title || null,
    email: visitor.email || null,
    phone: visitor.phone || null,
    isIdentified: true,
  });

  return visitor;
};

exports.trackVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.trackVisitor);

  const [workspace, website, widget, existingVisitor] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  const now = new Date();
  const updatePayload = { lastActiveAt: now, lastSeenAt: now, isOnline: true };

  if (validatedPayload.currentPage) {
    updatePayload.currentPage = sanitize.safePageUrl(validatedPayload.currentPage);
  }

  const visitor = await visitorRepository.updateVisitorById(String(existingVisitor?._id), updatePayload);

  await presence.setVisitorOnline(String(workspace?._id), String(visitor?._id)).catch(() => {});

  if (updatePayload.currentPage) {
    emitters.toWorkspace(String(workspace?._id), SOCKET_EVENTS.VISITOR_UPDATED, {
      visitorId: String(visitor?._id),
      currentPage: updatePayload.currentPage,
    });
  }

  return { tracked: true };
};

exports.offlineVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.offlineVisitor);

  const [workspace, website, widget, visitor] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  await presence.setVisitorOffline(String(workspace?._id), String(visitor?._id)).catch(() => {});

  await visitorRepository.updateVisitorById(String(visitor?._id), { isOnline: false, lastSeenAt: new Date() });

  emitters.toWorkspace(String(workspace?._id), SOCKET_EVENTS.VISITOR_OFFLINE, { visitorId: String(visitor?._id) });
};

// Conversation
exports.getConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getConversation);

  await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  const conversation = await conversationValidation.throwErrorIfConversationDoesNotExistInContext(
    validatedPayload.id,
    validatedPayload.workspace,
    validatedPayload.website,
    validatedPayload.widget,
    validatedPayload.visitor,
  );

  return conversation;
};

exports.getMessages = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getMessages);

  const [workspace, website, widget, visitor, conversation] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
    conversationValidation.throwErrorIfConversationDoesNotExistInContext(
      validatedPayload.id,
      validatedPayload.workspace,
      validatedPayload.website,
      validatedPayload.widget,
      validatedPayload.visitor,
    ),
  ]);

  const filters = {
    workspace: String(workspace?._id),
    conversation: String(conversation?._id),
    visitor: String(visitor?._id),
  };

  return messageService.getAllMessages(filters);
};

exports.sendMessage = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.sendMessage);

  const [workspace, website, widget, visitor, conversation] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
    conversationValidation.throwErrorIfConversationDoesNotExistInContext(
      validatedPayload.id,
      validatedPayload.workspace,
      validatedPayload.website,
      validatedPayload.widget,
      validatedPayload.visitor,
    ),
  ]);

  const messagePayload = {
    workspace: workspace?._id,
    conversation: conversation?._id,
    senderType: TYPES.SENDER.VISITOR,
    visitor: visitor?._id,
    type: validatedPayload.type,
    content: sanitize.cleanText(validatedPayload.content, { maxLength: 10000 }),
    deliveredAt: new Date(),
  };

  return messageService.createMessage(messagePayload);
};

exports.readConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.readConversation);

  const [workspace, website, widget, visitor, conversation] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
    conversationValidation.throwErrorIfConversationDoesNotExistInContext(
      validatedPayload.id,
      validatedPayload.workspace,
      validatedPayload.website,
      validatedPayload.widget,
      validatedPayload.visitor,
    ),
  ]);

  const now = new Date();

  await messageRepository.bulkUpdateMessages(
    {
      workspace: String(workspace?._id),
      conversation: String(conversation?._id),
      senderType: { $in: [TYPES.SENDER.USER, TYPES.SENDER.SYSTEM] },
    },
    { readAt: now },
  );

  await conversationRepository.updateConversationById(String(conversation?._id), {
    $set: { visitorUnreadCount: 0, visitorLastReadAt: now },
  });

  const emitterPayload = { conversationId: String(conversation._id), readerType: "visitor", readAt: now };

  emitters.toConversation(String(conversation._id), SOCKET_EVENTS.MESSAGE_READ, emitterPayload);
  emitters.toWorkspace(String(workspace._id), SOCKET_EVENTS.MESSAGE_READ, emitterPayload);

  return { success: true, readAt: now };
};

exports.closeConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.closeConversation);

  const [workspace, website, widget, visitor, conversation] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
    conversationValidation.throwErrorIfConversationDoesNotExistInContext(
      validatedPayload.id,
      validatedPayload.workspace,
      validatedPayload.website,
      validatedPayload.widget,
      validatedPayload.visitor,
    ),
  ]);

  conversationValidation.throwErrorIfConversationIsClosed(conversation);

  const now = new Date();

  const messagePayload = {
    workspace: workspace?._id,
    conversation: conversation?._id,
    senderType: TYPES.SENDER.SYSTEM,
    visitor: visitor?._id,
    type: TYPES.MESSAGE.SYSTEM,
    content: "The visitor ended this conversation",
    deliveredAt: now,
  };

  await messageRepository.createMessage(messagePayload);

  const updatedConversation = await conversationRepository.updateConversationById(String(conversation?._id), {
    status: STATUSES.CONVERSATION.CLOSED,
    closedAt: now,
    closedBy: null,
  });

  emitters.toWorkspace(String(workspace._id), SOCKET_EVENTS.CONVERSATION_CLOSED, {
    conversationId: String(conversation._id),
    closedByVisitor: true,
    conversation,
  });

  emitters.toConversation(conversation._id, SOCKET_EVENTS.CONVERSATION_CLOSED, {
    conversationId: String(conversation._id),
    closedByVisitor: true,
  });

  return updatedConversation;
};
