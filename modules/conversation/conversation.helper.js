const userHelpers = require("../user/user.helper");
const visitorHelpers = require("../visitor/visitor.helper");

// Environment Variables
const env = require("../../config/env");

// Realtime
const emitters = require("../../realtime/emitters");

// Commons
const { SOCKET_EVENTS, TYPES } = require("../../common/constants");

exports.transformTag = (tag) => {
  return tag && tag.name ? { id: String(tag._id || tag.id), name: tag.name, color: tag.color } : { id: String(tag) };
};

exports.transformConversation = (conversation, { visitor, assignedTo, tags, website, widget } = {}) => {
  if (!conversation) return null;
  const last = conversation.lastMessage || {};

  return {
    id: String(conversation._id || conversation.id),
    workspaceId: String(conversation.workspace),
    websiteId: String(conversation.website),
    widgetId: String(conversation.widget),
    status: conversation.status,
    priority: conversation.priority,
    subject: conversation.subject || null,
    isAssigned: Boolean(conversation.assignedTo),
    assignedTo: assignedTo ? userHelpers.transformUserSummary(assignedTo) : conversation.assignedTo ? { id: String(conversation.assignedTo) } : null,
    assignedAt: conversation.assignedAt || null,
    visitor: visitor ? visitorHelpers.transformVisitorSummary(visitor) : { id: String(conversation.visitor) },
    website: website ? { id: String(website._id), name: website.name, domain: website.domain } : undefined,
    widget: widget ? { id: String(widget._id), name: widget.name } : undefined,
    tags: (tags || conversation.tags || []).map(transformTag),
    lastMessage: last.createdAt
      ? {
          id: last.message ? String(last.message) : null,
          senderType: last.senderType,
          type: last.type,
          preview: last.preview,
          createdAt: last.createdAt,
        }
      : null,
    lastMessageAt: conversation.lastMessageAt,
    messageCount: conversation.messageCount || 0,
    agentUnreadCount: conversation.agentUnreadCount || 0,
    firstResponseAt: conversation.firstResponseAt || null,
    closedAt: conversation.closedAt || null,
    reopenedAt: conversation.reopenedAt || null,
    startedPage: conversation.startedPage || null,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
};

exports.transformConversationForVisitor = (conversation, { assignedTo } = {}) => {
  if (!conversation) return null;
  const last = conversation.lastMessage || {};

  return {
    id: String(conversation._id || conversation.id),
    status: conversation.status,
    agent: assignedTo
      ? {
          name: assignedTo.name,
          avatar: `${env.BASE_URL}/${assignedTo.avatar.filePath}` || null,
        }
      : null,
    lastMessage: last
      ? {
          senderType: last.senderType,
          content: last.content,
          attachments: attachments.map((attachment) => `${env.BASE_URL}/${attachment.filePath}`),
          createdAt: last.createdAt,
        }
      : null,
    lastMessageAt: conversation.lastMessageAt,
    unreadCount: conversation.visitorUnreadCount || 0,
    createdAt: conversation.createdAt,
  };
};

exports.announceAssignment = async ({ workspace, conversation, assignee, assignedTo, implicit }) => {
  const payload = await hydrateConversation(workspace._id, conversation);

  emitters.toWorkspace(workspace._id, SOCKET_EVENTS.CONVERSATION_ASSIGNED, {
    conversationId: String(conversation._id),
    assignedTo: payload ? payload.assignedTo : { id: String(conversation.assignedTo) },
    implicit: Boolean(implicit),
    conversation: payload,
  });

  emitters.toConversation(conversation._id, SOCKET_EVENTS.CONVERSATION_UPDATED, { conversation: payload });

  if (!idEquals(assignedTo, conversation.assignedTo)) {
    await notificationService.notify({
      users: [conversation.assignedTo],
      workspace: workspace._id,
      type: TYPES.NOTIFICATION.CONVERSATION_ASSIGNED,
      title: "A conversation was assigned to you",
      message: assignee ? `Assigned in ${workspace.title}` : "",
      data: { conversationId: String(conversation._id), workspaceId: String(workspace._id) },
      email:
        assignee && assignee.email
          ? {
              kind: "generic",
              to: assignee.email,
              title: "A conversation was assigned to you",
              message: `You have been assigned a conversation in ${workspace.title}.`,
              actionPath: `/workspaces/${workspace._id}/conversations/${conversation._id}`,
            }
          : null,
    });
  }

  return payload;
};

exports.announceUnassignedConversation = async ({ workspace, conversation, website, visitor, preview }) => {
  const payload = await hydrateConversation(workspace._id, conversation);

  emitters.toWorkspace(workspace._id, SOCKET_EVENTS.CONVERSATION_CREATED, {
    conversationId: String(conversation._id),
    isUnassigned: true,
    conversation: payload,
  });

  const recipients = await eligibleHandlerIds(workspace._id);
  if (!recipients.length) return payload;

  const users = await userRepository.findByIds(recipients);

  await notificationService.notify({
    users: recipients,
    workspace: workspace._id,
    type: NOTIFICATION_TYPES.NEW_CONVERSATION,
    title: "New chat waiting in the queue",
    message: preview ? String(preview).slice(0, 140) : "A visitor started a new conversation.",
    data: {
      conversationId: String(conversation._id),
      workspaceId: String(workspace._id),
      websiteId: String(conversation.website),
      visitorId: String(conversation.visitor),
    },
    email: {
      kind: "new-conversation",
      to: users.map((u) => u.email).filter(Boolean),
      workspace: { _id: String(workspace._id), name: workspace.name },
      website: website ? { name: website.name } : null,
      visitor: { name: visitor ? visitor.name : null, email: visitor ? visitor.email : null },
      conversationId: String(conversation._id),
      preview,
    },
  });

  return payload;
};
