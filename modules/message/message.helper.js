const { TYPES } = require("../../common/constants");
const { transformUserSummary } = require("../user/user.helper");
const { transformVisitorSummary } = require("../visitor/visitor.helper");

const transformMessageAttachment = (attachment, { downloadUrlBuilder } = {}) => ({
  id: String(attachment.attachment),
  name: attachment.originalName,
  mimeType: attachment.mimeType,
  size: attachment.size,
  url: downloadUrlBuilder ? downloadUrlBuilder(attachment.attachment) : null,
});

exports.transformMessage = (message, { sender, visitor, downloadUrlBuilder } = {}) => {
  if (!message) return null;
  return {
    id: String(message._id || message.id),
    conversationId: String(message.conversation),
    senderType: message.senderType,
    type: message.type,
    isInternalNote: message.type === TYPES.MESSAGE.INTERNAL_NOTE,
    content: message.content || "",
    attachments: (message.attachments || []).map((a) => transformMessageAttachment(a, { downloadUrlBuilder })),
    sender: sender ? transformUserSummary(sender) : message.sender ? { id: String(message.sender) } : null,
    visitor: visitor ? transformVisitorSummary(visitor) : message.visitor ? { id: String(message.visitor) } : null,
    metadata: message.metadata || {},
    deliveredAt: message.deliveredAt || null,
    readAt: message.readAt || null,
    editedAt: message.editedAt || null,
    createdAt: message.createdAt,
  };
};

exports.transformMessageForVisitor = (message, { sender, downloadUrlBuilder } = {}) => {
  if (!message) return null;
  if (message.type === TYPES.MESSAGE.INTERNAL_NOTE) return null;
  if (message.deletedAt) return null;

  return {
    id: String(message._id || message.id),
    conversationId: String(message.conversation),
    senderType: message.senderType,
    type: message.type,
    content: message.content || "",
    attachments: (message.attachments || []).map((a) => transformMessageAttachment(a, { downloadUrlBuilder })),
    agent: message.senderType === TYPES.SENDER.USER && sender ? { name: sender.name, avatar: sender.avatar || null } : null,
    readAt: message.readAt || null,
    createdAt: message.createdAt,
  };
};

/** Short preview stored on the conversation for inbox lists. */
exports.buildPreview = (message) => {
  if (message.content) return String(message.content).slice(0, 200);
  const first = (message.attachments || [])[0];
  if (first) return `[${first.mimeType.startsWith("image/") ? "Image" : "File"}] ${first.originalName}`;
  return "";
};
