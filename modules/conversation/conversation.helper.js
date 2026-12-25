const lodash = require("lodash");

// Realtime
const emitters = require("../../realtime/emitters");

// Jobs
const notificationHandlers = require("../../jobs/handlers/notification.handler");

// Commons
const { MESSAGE, SOCKET_EVENTS, TYPES } = require("../../common/constants");

exports.notifyAssignedConversation = async ({ conversation, workspace, implicit = false }) => {
  emitters.toWorkspace(String(conversation?.workspace?._id), SOCKET_EVENTS.CONVERSATION_ASSIGNED, {
    conversationId: String(conversation?._id),
    assignedTo: String(conversation?.assignedTo?._id),
    implicit: Boolean(implicit),
    conversation,
  });

  emitters.toConversation(String(conversation?._id), SOCKET_EVENTS.CONVERSATION_UPDATED, { conversation });

  await notificationHandlers.publish({
    workspace: workspace?._id,
    users: [conversation?.assignedTo?._id],
    type: TYPES.NOTIFICATION.CONVERSATION_ASSIGNED,
    title: "A conversation is assigned to you",
    message: MESSAGE.notification.conversation.assigned(lodash.startCase(workspace?.title)),
    metadata: {
      conversationId: conversation?._id,
      workspaceId: workspace?._id,
    },
  });

  return conversation;
};

exports.notifyUnassignedConversation = async ({ conversation, workspace }) => {
  emitters.toWorkspace(String(workspace?._id), SOCKET_EVENTS.CONVERSATION_CREATED, {
    conversationId: String(conversation?._id),
    isUnassigned: true,
    conversation,
  });

  await notificationHandlers.publish({
    workspace: workspace?._id,
    type: TYPES.NOTIFICATION.NEW_CONVERSATION,
    title: "New chat waiting in the queue",
    message: MESSAGE.notification.conversation.unassigned(lodash.startCase(workspace?.title)),
    metadata: {
      conversationId: conversation?._id,
      workspaceId: conversation?._id,
      websiteId: conversation?.website,
      visitorId: conversation?.visitor,
    },
  });

  return conversation;
};
