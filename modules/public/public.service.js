const Boom = require("@hapi/boom");
const lodash = require("lodash");

// Services
const visitorService = require("../visitor/visitor.service");
const conversationService = require("../conversation/conversation.service");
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

// Environment Variables
const env = require("../../config/env");

// Helpers
const publicHelpers = require("./public.helper");
const widgetHelpers = require("../widget/widget.helper");
const conversationHelpers = require("../conversation/conversation.helper");

// Commons
const sanitize = require("../../common/utils/sanitize");
const authHelpers = require("../../common/helpers/authHelper");
const removeUploadedFiles = require("../../common/utils/removeUploadedFiles");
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

  const widgetPublicConfig = widgetHelpers.transformPublicWidgetConfig(widget, { website, isOnline: agentsOnline > 0, agents: agentsOnline });

  return {
    success: true,
    message: `[${env.APP_NAME}] Widget configuration fetched successfully`,
    data: widgetPublicConfig,
  };
};

// Visitor
exports.createVisitor = async (payload) => {
  try {
    const { publicKey, req, ...validatedPayload } = joi.validate(payload, joiSchema.createVisitor);

    const { widget, website, workspace } = await widgetHelpers.resolveByPublicKey(publicKey);

    await widgetHelpers.assertOriginAllowed(website, req);

    const visitorPayload = {
      ...validatedPayload,
      workspace: workspace?._id,
      website: website?._id,
      widget: widget?._id,
    };

    const visitor = await visitorService.createVisitor(visitorPayload, req);

    const visitorToken = authHelpers.signToken({
      payload: {
        visitorId: visitor?._id,
        workspaceId: workspace?._id,
        websiteId: website?._id,
        widgetId: widget?._id,
        anonymousId: visitor?.anonymousId,
      },
      secret: env.JWT.WIDGET_TOKEN_SECRET,
      expiresIn: env.JWT.WIDGET_TOKEN_EXPIRES_IN,
      audience: TYPES.JWT_AUDIENCE.WIDGET,
      subject: String(visitor?._id),
      type: TYPES.JWT_TOKEN.VISITOR,
    });

    const conversation = await conversationRepository.getConversationByVisitorIdAndWorkspaceId(visitor?._id, workspace?._id);

    return {
      success: true,
      message: `[${env.APP_NAME}] Visitor initialized successfully`,
      data: {
        // The widget stores anonymousId and sends it back on the next visit, so it gets the secret key, not the visible ID
        visitor: { ...publicHelpers.transformVisitorPayload(visitor), anonymousId: await visitorRepository.getResumeKey(visitor?._id) },
        activeConversation: conversation ? await publicHelpers.transformConversationPayload(conversation) : null,
        visitorToken,
      },
    };
  } catch (error) {
    console.log(error);
    throw error;
  }
};

exports.identifyVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.identifyVisitor);

  const [workspace, website, widget, existingVisitor] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  const updatePayload = { id: existingVisitor?._id, workspace: workspace?._id, isIdentified: true, lastActiveAt: new Date() };

  if (validatedPayload.title && validatedPayload.title !== existingVisitor?.title) {
    updatePayload.title = sanitize.cleanText(validatedPayload.title, { maxLength: 120 });
  }

  if (validatedPayload.email && validatedPayload.email !== existingVisitor?.email) {
    updatePayload.email = validatedPayload.email;
  }

  if (validatedPayload.phone && validatedPayload.phone !== existingVisitor?.phone) {
    updatePayload.phone = sanitize.cleanText(validatedPayload.phone, { maxLength: 40 });
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingVisitor?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  const visitor = await visitorService.updateVisitor(updatePayload);

  emitters.toWorkspace(String(workspace._id), SOCKET_EVENTS.VISITOR_UPDATED, {
    visitorId: String(visitor._id),
    name: visitor.title || null,
    email: visitor.email || null,
    phone: visitor.phone || null,
    isIdentified: true,
  });

  return {
    success: true,
    message: `[${env.APP_NAME}] Visitor identified successfully`,
    data: publicHelpers.transformVisitorPayload(visitor),
  };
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
  const updatePayload = { id: existingVisitor?._id, workspace: workspace?._id, lastActiveAt: now, lastSeenAt: now, isOnline: true };

  if (validatedPayload.currentPage) {
    updatePayload.currentPage = sanitize.safePageUrl(validatedPayload.currentPage);
  }

  const visitor = await visitorService.updateVisitor(updatePayload);

  await presence.setVisitorOnline(String(workspace?._id), String(visitor?._id)).catch(() => {});

  if (updatePayload.currentPage) {
    emitters.toWorkspace(String(workspace?._id), SOCKET_EVENTS.VISITOR_UPDATED, {
      visitorId: String(visitor?._id),
      currentPage: updatePayload.currentPage,
    });
  }

  return {
    success: true,
    message: `[${env.APP_NAME}] Visitor tracked successfully`,
    data: { tracked: true },
  };
};

exports.offlineVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.offlineVisitor);

  const [workspace, website, widget, existingVisitor] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  const visitor = await visitorService.updateVisitor({ id: existingVisitor?._id, workspace: workspace?._id, isOnline: false, lastSeenAt: new Date() });

  await presence.setVisitorOffline(String(workspace?._id), String(existingVisitor?._id)).catch(() => {});

  emitters.toWorkspace(String(workspace?._id), SOCKET_EVENTS.VISITOR_OFFLINE, { visitorId: String(existingVisitor?._id) });

  return {
    success: true,
    message: `[${env.APP_NAME}] Visitor offline successfully`,
    data: publicHelpers.transformVisitorPayload(visitor),
  };
};

// Conversation
exports.startConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.startConversation);

  const [workspace, website, widget, visitor] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
    visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget),
  ]);

  if (!visitor.isIdentified) {
    const details = publicHelpers.parseVisitorDetails(widget?.settings?.preChatForm?.fields, validatedPayload.content);

    if (Object.keys(details).length) {
      await exports.identifyVisitor({
        workspace: String(workspace._id),
        website: String(website._id),
        widget: String(widget._id),
        visitor: String(visitor._id),
        metadata: visitor.metadata,
        ...details,
      });
    }
  }

  const now = new Date();

  const { conversation, created } = await conversationService.getOrCreateConversation({
    workspace: workspace?._id,
    website: website?._id,
    widget: widget?._id,
    visitor: visitor?._id,
    subject: validatedPayload.subject,
    startedPage: sanitize.safePageUrl(validatedPayload.startedPage),
  });

  const message = await messageService.createMessage({
    workspace: workspace?._id,
    conversation: conversation?._id,
    senderType: TYPES.SENDER.VISITOR,
    visitor: visitor?._id,
    content: validatedPayload.content,
    deliveredAt: now,
  });

  const updatedConversation = await conversationService.updateConversation({
    id: conversation?._id,
    workspace: workspace?._id,
    lastMessage: message?._id,
    lastMessageAt: now,
    messageCount: conversation?.messageCount + 1,
    agentUnreadCount: conversation?.agentUnreadCount + 1,
  });

  if (created) {
    await conversationHelpers.notifyUnassignedConversation({
      conversation: updatedConversation,
      workspace,
    });
  }

  return {
    success: true,
    message: `[${env.APP_NAME}] Conversation started successfully`,
    data: {
      conversation: publicHelpers.toVisitorConversation(updatedConversation),
      message: publicHelpers.toVisitorMessage(message),
      created,
    },
  };
};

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

  return {
    success: true,
    message: `[${env.APP_NAME}] Conversation fetched successfully`,
    data: publicHelpers.toVisitorConversation(conversation),
  };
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
    // Staff notes stay in the dashboard
    type: { $ne: TYPES.MESSAGE.INTERNAL_NOTE },
  };

  const messages = await messageService.getAllMessages(filters);

  return {
    success: true,
    message: `[${env.APP_NAME}] Conversation messages fetched successfully`,
    data: messages.map(publicHelpers.toVisitorMessage),
  };
};

exports.sendMessage = async (payload, attachmentPayload) => {
  try {
    const validatedPayload = joi.validate(payload, joiSchema.sendMessage);

    if (!validatedPayload.content && !attachmentPayload?.attachments?.length) {
      throw Boom.badRequest("Message is required");
    }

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

    const messagePayload = {
      workspace: workspace?._id,
      conversation: conversation?._id,
      senderType: TYPES.SENDER.VISITOR,
      visitor: visitor?._id,
      type: TYPES.MESSAGE.TEXT,
      content: sanitize.cleanText(validatedPayload.content, { maxLength: 10000 }),
      deliveredAt: now,
    };

    const message = await messageService.createMessage(messagePayload, attachmentPayload);

    await conversationService.updateConversation({
      id: conversation?._id,
      workspace: workspace?._id,
      lastMessage: message?._id,
      lastMessageAt: now,
      messageCount: conversation?.messageCount + 1,
      agentUnreadCount: conversation?.agentUnreadCount + 1,
    });

    return {
      success: true,
      message: `[${env.APP_NAME}] Conversation message sent successfully`,
      data: publicHelpers.toVisitorMessage(message),
    };
  } catch (error) {
    await removeUploadedFiles({ files: attachmentPayload });
    throw error;
  }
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

  await conversationService.updateConversation({ id: conversation?._id, workspace: workspace?._id, visitorUnreadCount: 0, visitorLastReadAt: now });

  const emitterPayload = { conversationId: String(conversation._id), readerType: TYPES.SENDER.VISITOR, readAt: now };

  emitters.toConversation(String(conversation._id), SOCKET_EVENTS.MESSAGE_READ, emitterPayload);
  emitters.toWorkspace(String(workspace._id), SOCKET_EVENTS.MESSAGE_READ, emitterPayload);

  return {
    success: true,
    message: `[${env.APP_NAME}] Conversation read successfully`,
    data: { readAt: now },
  };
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

  const message = await messageService.createMessage({
    workspace: workspace?._id,
    conversation: conversation?._id,
    senderType: TYPES.SENDER.SYSTEM,
    type: TYPES.MESSAGE.SYSTEM,
    content: "This visitor ended the conversation",
    deliveredAt: now,
  });

  const updatedConversation = await conversationService.updateConversation({
    id: conversation?._id,
    workspace: workspace?._id,
    status: STATUSES.CONVERSATION.CLOSED,
    closedAt: now,
    lastMessage: message?._id,
    lastMessageAt: now,
    messageCount: conversation?.messageCount + 1,
    agentUnreadCount: conversation?.agentUnreadCount + 1,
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

  return {
    success: true,
    message: `[${env.APP_NAME}] Conversation closed successfully`,
    data: publicHelpers.toVisitorConversation(updatedConversation),
  };
};
