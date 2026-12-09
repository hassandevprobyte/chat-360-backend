// Repositories
const userRepository = require("../user/user.repository");

exports.transformVisitorPayload = (visitor) => {
  if (!visitor) {
    return null;
  }

  return {
    id: String(visitor?._id || visitor?.id),
    anonymousId: visitor?.anonymousId,
    name: visitor?.name || null,
    email: visitor?.email || null,
    phone: visitor?.phone || null,
    isIdentified: Boolean(visitor?.isIdentified),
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
