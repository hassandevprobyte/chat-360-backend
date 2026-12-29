const Boom = require("@hapi/boom");

// Environemnt Variables
const env = require("../../config/env");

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
