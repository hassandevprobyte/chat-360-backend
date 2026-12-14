const Boom = require("@hapi/boom");

// Repositories
const messageRepository = require("./message.repository");

// Constants
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfMessageDoesNotExist = async (messageId) => {
  const message = await messageRepository.getMessageById(messageId);

  if (!message) {
    throw Boom.notFound(MESSAGE.error.message.notFound);
  }

  return message;
};

exports.throwErrorIfMessageDoesNotExistInContextOfWorkspace = async (messageId, workspaceId) => {
  const message = await messageRepository.getMessageByIdAndWorkspaceId(messageId, workspaceId);

  if (!message) {
    throw Boom.notFound(MESSAGE.error.message.notFound);
  }

  return message;
};

exports.throwErrorIfMessageDoesNotExistInContext = async (messageId, workspaceId, conversationId) => {
  const message = await messageRepository.getMessageByContext(messageId, workspaceId, conversationId);

  if (!message) {
    throw Boom.notFound(MESSAGE.error.message.notFound);
  }

  return message;
};
