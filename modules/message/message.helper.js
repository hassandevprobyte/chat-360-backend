const lodash = require("lodash");
const Boom = require("@hapi/boom");

// Services
const emailService = require("../../services/email/email.service");

// Jobs
const notificationHandlers = require("../../jobs/handlers/notification.handler");

// Realtime
const emitters = require("../../realtime/emitters");
const presence = require("../../realtime/presence");

// Environemnt Variables
const env = require("../../config/env");

// Helpers
const publicHelpers = require("../public/public.helper");

// Commons
const { SOCKET_EVENTS, STATUSES, TYPES } = require("../../common/constants");

exports.buildPreview = (message) => {
  if (message.isDeleted) {
    throw Boom.badRequest("This message was deleted");
  }

  if (message.content?.trim()) {
    return message.content.trim().slice(0, 200);
  }

  const attachment = message.attachments?.[0];

  if (!attachment) return "";

  const isImage = attachment.mimeType?.startsWith("image/");

  return `[${isImage ? "Image" : "File"}] ${attachment.originalName || "Attachment"}`;
};

exports.transformMessage = (message) => {
  const workspace = message?.workspace || {};
  const conversation = message?.conversation || {};
  const sender = message?.sender || {};
  const visitor = message?.visitor || {};
  const attachments = message?.attachments || [];

  return {
    id: message?._id,
    workspace: {
      slug: workspace?.slug || null,
      title: workspace?.title || null,
      avatar: workspace?.avatar || null,
    },
    conversation: {
      status: conversation?.status || null,
      priority: conversation?.priority || null,
      subject: conversation?.subject || null,
    },
    sender: {
      id: sender?._id || null,
      name: sender?.name || null,
      email: sender?.email || null,
      avatar: sender?.avatar?.filePath ? `${env.BASE_URL}/${sender.avatar.filePath}` : null,
      role: sender?.role || null,
    },
    visitor: {
      id: visitor?._id || null,
      anonymousId: visitor?.anonymousId || null,
      title: visitor?.title || null,
      email: visitor?.email || null,
      phone: visitor?.phone || null,
      isIdentified: visitor?.isIdentified || null,
      isOnline: visitor?.isOnline || null,
    },
    senderType: message?.senderType || null,
    type: message?.type || null,
    content: message?.content || null,
    attachments: attachments.map((attachment) => `${env.BASE_URL}/${attachment?.filePath}`) || [],
    deliveredAt: message?.deliveredAt || null,
    readAt: message?.readAt || null,
    editedAt: message?.editedAt || null,
    deletedAt: message?.deletedAt || null,
    isDeleted: message?.isDeleted || null,
    metadata: message?.metadata || null,
  };
};

exports.notifyNewMessage = async ({ workspace, conversation, visitor, message }) => {
  emitters.toWorkspace(workspace?._id, SOCKET_EVENTS.MESSAGE_CREATED, {
    conversationId: String(conversation?._id),
    message,
  });

  emitters.toConversation(conversation?._id, SOCKET_EVENTS.MESSAGE_CREATED, {
    conversationId: String(conversation?._id),
    message,
  });

  if (message?.type !== TYPES.MESSAGE.INTERNAL_NOTE) {
    emitters.toVisitor(visitor?._id, SOCKET_EVENTS.MESSAGE_CREATED, {
      conversationId: String(conversation?._id),
      message: publicHelpers.toVisitorMessage(message),
    });
  }

  if (message?.senderType === TYPES.SENDER.VISITOR && conversation?.assignedTo?._id) {
    await notificationHandlers.publish({
      workspace: workspace?._id,
      users: [conversation.assignedTo._id],
      type: TYPES.NOTIFICATION.NEW_MESSAGE,
      title: `New message from ${lodash.startCase(visitor?.title) || visitor?.anonymousId}`,
      message: exports.buildPreview(message),
      metadata: {
        conversationId: conversation._id,
        workspaceId: workspace._id,
        visitorId: visitor?._id,
      },
    });

    const { status } = await presence.getStatus(workspace?._id, conversation?.assignedTo?._id);

    if (status !== STATUSES.PRESENCE.ONLINE) {
      await emailService.sendNewMessageEmail({
        email: conversation?.assignedTo?.email,
        assigneeName: conversation?.assignedTo?.name,
        workspaceName: workspace?.title,
        websiteName: conversation?.website?.title,
        visitorName: conversation?.visitor?.title,
        visitorEmail: conversation?.visitor?.email,
        message: exports.buildPreview(message),
        conversationUrl: `${env.APP_URL}/${workspace?.slug}/conversations/${conversation?._id}`,
      });
    }
  }
};
