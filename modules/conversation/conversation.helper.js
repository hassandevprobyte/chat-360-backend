const lodash = require("lodash");

// Services
const emailService = require("../../services/email/email.service");

// Realtime
const emitters = require("../../realtime/emitters");

// Jobs
const notificationHandlers = require("../../jobs/handlers/notification.handler");

// Environment Variables
const env = require("../../config/env");

// Helpers
const messageHelpers = require("../message/message.helper");

// Commons
const { MESSAGE, SOCKET_EVENTS, TYPES } = require("../../common/constants");

exports.notifyAssignedConversation = async ({ conversation, implicit = false }) => {
  emitters.toWorkspace(String(conversation?.workspace?._id), SOCKET_EVENTS.CONVERSATION_ASSIGNED, {
    conversationId: String(conversation?._id),
    assignedTo: String(conversation?.assignedTo?._id),
    implicit: Boolean(implicit),
    conversation,
  });

  emitters.toConversation(String(conversation?._id), SOCKET_EVENTS.CONVERSATION_UPDATED, { conversation });

  await notificationHandlers.publish({
    workspace: conversation?.workspace?._id,
    users: [conversation?.assignedTo?._id],
    type: TYPES.NOTIFICATION.CONVERSATION_ASSIGNED,
    title: "A conversation is assigned to you",
    message: MESSAGE.notification.conversation.assigned(lodash.startCase(conversation?.workspace?.title)),
    metadata: {
      conversationId: conversation?._id,
      workspaceId: conversation?.workspace?._id,
    },
  });

  await emailService.sendNewConversationEmail({
    email: conversation?.assignedTo?.email,
    assigneeName: conversation?.assignedTo?.name,
    workspaceName: conversation?.workspace?.title,
    websiteName: conversation?.website?.title,
    visitorName: conversation?.visitor?.title,
    visitorEmail: conversation?.visitor?.email,
    message: messageHelpers.buildPreview(conversation?.lastMessage),
    conversationUrl: `${env.APP_URL}/${conversation?.workspace?.slug}/conversations/${conversation?._id}`,
  });

  return conversation;
};

exports.notifyUnassignedConversation = async ({ conversation }) => {
  emitters.toWorkspace(String(conversation?.workspace?._id), SOCKET_EVENTS.CONVERSATION_CREATED, {
    conversationId: String(conversation?._id),
    isUnassigned: true,
    conversation,
  });

  await notificationHandlers.publish({
    workspace: conversation?.workspace?._id,
    type: TYPES.NOTIFICATION.NEW_CONVERSATION,
    title: "New chat waiting in the queue",
    message: MESSAGE.notification.conversation.unassigned(lodash.startCase(conversation?.workspace?.title)),
    metadata: {
      conversationId: conversation?._id,
      workspaceId: conversation?._id,
      websiteId: conversation?.website,
      visitorId: conversation?.visitor,
    },
  });

  return conversation;
};
