const Boom = require("@hapi/boom");

// Repositories
const conversationRepository = require("./conversation.repository");

// Constants
const { MESSAGE, STATUSES } = require("../../common/constants");

exports.throwErrorIfConversationDoesNotExistInContextOfWorkspace = async (conversationId, workspaceId) => {
  const conversation = await conversationRepository.getConversationByIdAndWorkspaceId(conversationId, workspaceId);

  if (!conversation) {
    throw Boom.notFound(MESSAGE.error.conversation.notFound);
  }

  return conversation;
};

exports.throwErrorIfConversationDoesNotExistInContext = async (conversationId, workspaceId, websiteId, widgetId, visitorId) => {
  const conversation = await conversationRepository.getConversationByContext(conversationId, workspaceId, websiteId, widgetId, visitorId);

  if (!conversation) {
    throw Boom.notFound(MESSAGE.error.conversation.notFound);
  }

  return conversation;
};

exports.throwErrorIfConversationIsClosed = (conversation) => {
  if (conversation.status === STATUSES.CONVERSATION.CLOSED) {
    throw Boom.conflict(MESSAGE.error.conversation.markedClosed);
  }

  return conversation;
};

exports.throwErrorIfConversationIsClaimed = (conversation) => {
  if (conversation.assignedTo) {
    throw Boom.conflict(MESSAGE.error.conversation.alreadyClaimed);
  }

  return conversation;
};

exports.throwErrorIfConversationIsUnassigned = (conversation) => {
  if (!conversation.assignedTo && !conversation.assignedAt) {
    throw Boom.conflict(MESSAGE.error.conversation.alreadyUnassigned);
  }

  return conversation;
};
