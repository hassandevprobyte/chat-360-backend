// Services
const notificationService = require("../notification/notification.service");

// Repositories
const membershipRepository = require("../membership/membership.repository");
const userRepository = require("../user/user.repository");

// Realtime
const emitters = require("../../realtime/emitters");

// Commons
const { SOCKET_EVENTS, TYPES } = require("../../common/constants");
const sanitize = require("../../common/utils/sanitize");

exports.announceAssignment = async ({ conversation, implicit }) => {
  emitters.toWorkspace(String(conversation?.workspace?._id), SOCKET_EVENTS.CONVERSATION_ASSIGNED, {
    conversationId: String(conversation?.workspace?._id),
    assignedTo,
    implicit: Boolean(implicit),
    conversation,
  });

  emitters.toConversation(String(conversation?._id), SOCKET_EVENTS.CONVERSATION_UPDATED, { conversation });

  await notificationService.createNotification({
    workspace: String(conversation?.workspace?._id),
    users: [conversation?.assignedTo?._id],
    type: TYPES.NOTIFICATION.CONVERSATION_ASSIGNED,
    title: "A conversation is assigned to you",
    message: `A conversation is assigned to you in ${conversation?.workspace?.title} by ${conversation?.assignedAt?.name || "someone"}`,
    metadata: {
      conversationId: conversation?._id,
      workspaceId: conversation?.workspace?._id,
    },
  });

  return conversation;
};

exports.announceUnassignedConversation = async ({ conversation, message }) => {
  emitters.toWorkspace(String(conversation?.workspace?._id), SOCKET_EVENTS.CONVERSATION_CREATED, {
    conversationId: String(conversation._id),
    isUnassigned: true,
    conversation,
  });

  const memberships = await membershipRepository.getAllMemberships({
    workspace: String(String(conversation?.workspace?._id)),
  });

  if (!memberships.length) {
    return conversation;
  }

  const userIds = memberships.map((membership) => membership.user?._id).filter(Boolean);
  const users = await userRepository.getUsersByIds(userIds);

  if (!users.length) {
    return conversation;
  }

  const recepients = users.map((user) => user?._id).filter(Boolean);

  await notificationService.createNotification({
    workspace: conversation?.workspace?._id,
    users: recepients,
    type: TYPES.NOTIFICATION.NEW_CONVERSATION,
    title: "New chat waiting in the queue",
    message: message ? sanitize.cleanText(message, { maxLength: 500 }) : "A visitor started a new conversation.",
    metadata: {
      conversationId: conversation._id,
      workspaceId: conversation?.workspace._id,
      websiteId: conversation?.website?._id,
      visitorId: conversation?.visitor?._id,
    },
  });

  return conversation;
};
