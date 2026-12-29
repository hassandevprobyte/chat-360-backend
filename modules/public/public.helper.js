// Environment Variables
const env = require("../../config/env");

// Validations
const joiSchema = require("./public.schema");

// Repositories
const userRepository = require("../user/user.repository");

exports.transformVisitorPayload = (visitor) => {
  if (!visitor) {
    return null;
  }

  return {
    id: String(visitor?._id || visitor?.id),
    name: visitor?.title || null,
    email: visitor?.email || null,
    phone: visitor?.phone || null,
    isIdentified: Boolean(visitor?.isIdentified),
  };
};

const publicAttachment = ({ _id, originalName, mimeType, size, filePath }) => ({ _id, name: originalName, mimeType, size, url: filePath ? `${env.BASE_URL}/${filePath.replace(/\\/g, "/")}` : null });

const publicUser = (user) => (user?._id ? { _id: user._id, name: user.name, avatar: user.avatar || null } : null);

// The widget sends its form as text, one "Label: value" line per field, so the details are read back from it.
exports.parseVisitorDetails = (fields = [], content = "") => {
  const lines = String(content).split("\n");
  const details = {};

  fields.forEach(({ key, label }) => {
    const line = lines.find((text) => text.startsWith(`${label}: `));
    const { error, value } = joiSchema.visitorDetails.validate({ [key]: line?.slice(label.length + 2) });

    // Other fields (company, message) and invalid values stay in the message only
    if (line && !error) {
      details[key] = value[key];
    }
  });

  return details;
};

// Visitors are anonymous: never send them the populated workspace, website or staff records
exports.toVisitorConversation = (conversation) => {
  if (!conversation) return null;

  return {
    _id: conversation._id,
    status: conversation.status,
    subject: conversation.subject,
    assignedTo: publicUser(conversation.assignedTo),
    visitorUnreadCount: conversation.visitorUnreadCount || 0,
    lastMessageAt: conversation.lastMessageAt,
    closedAt: conversation.closedAt,
    createdAt: conversation.createdAt,
  };
};

exports.toVisitorMessage = (message) => {
  if (!message) return null;

  const { conversation } = message;

  return {
    _id: message._id,
    id: message._id,
    conversation: conversation?._id ? { _id: conversation._id, status: conversation.status } : conversation,
    senderType: message.senderType,
    sender: publicUser(message.sender),
    type: message.type,
    content: message.content,
    attachments: (message.attachments || []).map(publicAttachment),
    deliveredAt: message.deliveredAt,
    readAt: message.readAt || null,
    createdAt: message.createdAt,
  };
};

exports.transformConversationForVisitor = (conversation, { assignedTo } = {}) => {
  if (!conversation) {
    return null;
  }

  const last = conversation?.lastMessage || {};
  return {
    id: String(conversation?._id || conversation?.id),
    status: conversation.status,
    agent: assignedTo ? { name: assignedTo?.name, avatar: assignedTo?.avatar || null } : null,
    lastMessage: last.createdAt ? { senderType: last?.senderType, preview: last?.preview, createdAt: last?.createdAt } : null,
    lastMessageAt: conversation?.lastMessageAt,
    unreadCount: conversation?.visitorUnreadCount || 0,
    createdAt: conversation?.createdAt,
  };
};

exports.transformConversationPayload = async (conversation) => {
  const assignee = conversation.assignedTo ? await userRepository.getUserById(conversation?.assignedTo?._id) : null;

  return exports.transformConversationForVisitor(conversation, { assignedTo: assignee });
};
