const lodash = require("lodash");

// Services
const conversationService = require("../conversation/conversation.service");
const notificationService = require("../notification/notification.service");

// Repositories
const messageRepository = require("./message.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./message.schema");
const messageValidation = require("./message.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const conversationValidation = require("../conversation/conversation.validation");
const membershipValidation = require("../membership/membership.validation");
const visitorValidation = require("../visitor/visitor.validation");
const userValidation = require("../user/user.validation");

// Helpers
const attachmentHelpers = require("../attachment/attachment.helper");
const messageHelpers = require("../message/message.helper");

// Realtime
const emitters = require("../../realtime/emitters");

// Commons
const { MODELS, TYPES, SOCKET_EVENTS } = require("../../common/constants");
const removeUploadedFiles = require("../../common/utils/removeUploadedFiles");
const validators = require("../../common/validators");

exports.getAllMessages = async (filters) => {
  return messageRepository.getAllMessages(filters);
};

exports.getMessagesWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [messages, totalCount] = await Promise.all([messageRepository.getMessagesWithPagination(filters, offset, pageSize, sort), messageRepository.getMessagesCount(filters)]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: messages, meta };
};

exports.getMessageById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getMessageById);

  return messageValidation.throwErrorIfMessageDoesNotExistInContext(validatedPayload.id, validatedPayload.workspace, validatedPayload.conversation);
};

exports.createMessage = async (payload, attachmentPayload) => {
  try {
    const validatedPayload = joi.validate(payload, joiSchema.createMessage);

    const [workspace, conversation] = await Promise.all([
      workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
      conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.conversation, validatedPayload.workspace),
    ]);

    if (validatedPayload.sender) {
      await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.sender);
      await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.sender, validatedPayload.workspace);
    }

    if (validatedPayload.type !== TYPES.MESSAGE.INTERNAL_NOTE) {
      conversationValidation.throwErrorIfConversationIsClosed(conversation);
    }

    if (validatedPayload.visitor) {
      await visitorValidation.throwErrorIfVisitorDoesNotExistInContextOfWorkspace(validatedPayload.visitor, validatedPayload.workspace);
    }

    const now = new Date();
    validatedPayload.deliveredAt = now;

    const message = await messageRepository.createMessage(validatedPayload);

    const conversationPayload = {
      id: conversation?._id,
      workspace: conversation?.workspace?._id,
      lastMessage: message?._id,
      lastMessageAt: message.createdAt,
      // ...(conversation.assignedTo ? {} : { assignedTo: String(sender), assingedAt: now }),
    };
    await conversationService.updateConversation(conversationPayload);

    const updatePayload = {};
    if (attachmentPayload?.attachments?.length) {
      await attachmentHelpers.buildAttachmentUpdate({
        update: updatePayload,
        field: "attachments",
        resource: MODELS.MESSAGE,
        resourceId: message._id,
        files: attachmentPayload?.attachments,
        uploadedBy: attachmentPayload?.uploadedBy,
      });
    }

    if (!Object.keys(updatePayload).length) return message;

    const updatedMessage = await messageRepository.updateMessageById(message._id, updatePayload);

    emitters.toWorkspace(workspace._id, SOCKET_EVENTS.MESSAGE_CREATED, {
      conversationId: String(conversation._id),
      message: updatedMessage,
    });

    emitters.toConversation(conversation._id, SOCKET_EVENTS.MESSAGE_CREATED, {
      conversationId: String(conversation._id),
      message: updatedMessage,
    });

    if (validatedPayload.type !== TYPES.MESSAGE.INTERNAL_NOTE) {
      emitters.toVisitor(conversation.visitor, SOCKET_EVENTS.MESSAGE_CREATED, {
        conversationId: String(conversation._id),
        message: updatedMessage,
      });

      const receipient = updatedMessage.senderType === TYPES.SENDER.VISITOR ? String(conversation?.visitor?._id) : String(conversation.assignedTo?._id);

      await notificationService.createNotification({
        workspace: workspace?._id,
        users: [receipient],
        type: TYPES.NOTIFICATION.NEW_MESSAGE,
        title: `New message from ${conversation?.visitor?.title || conversation?.visitor?.anonymousId}`,
        message: messageHelpers.buildPreview(message),
        metadata: {
          conversationId: String(conversation._id),
          workspaceId: String(workspace._id),
          visitorId: String(conversation?.visitor?._id),
        },
      });
    }

    return updatedMessage;
  } catch (error) {
    await removeUploadedFiles({ files: attachmentPayload });
    throw error;
  }
};

exports.updateMessage = async (payload, attachmentPayload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateMessage);

  const existingMessage = await messageValidation.throwErrorIfMessageDoesNotExistInContext(validatedPayload.id, validatedPayload.workspace, validatedPayload.conversation);
  const updatePayload = { editedAt: new Date() };

  if (validatedPayload.type && validatedPayload.type !== existingMessage?.type) {
    updatePayload.type = validatedPayload.type;
  }

  if (validatedPayload.content && validatedPayload.content !== existingMessage?.content) {
    updatePayload.content = validatedPayload.content;
  }

  if (validatedPayload.readAt && validatedPayload.readAt !== existingMessage?.readAt) {
    validators.isValidDateRange(existingMessage?.deliveredAt, validatedPayload.readAt);
    updatePayload.readAt = validatedPayload.readAt;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingMessage?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  await attachmentHelpers.buildAttachmentUpdate({
    update: updatePayload,
    field: "attachments",
    resource: MODELS.MESSAGE,
    resourceId: existingMessage?._id,
    removedIds: validatedPayload.removedAttachments,
    files: attachmentPayload?.attachments,
    uploadedBy: attachmentPayload?.uploadedBy,
    existingIds: (existingMessage?.attachments || []).map((attachment) => String(attachment._id)),
  });

  if (!Object.keys(updatePayload).length) return existingMessage;

  return messageRepository.updateMessageById(validatedPayload.id, updatePayload);
};

exports.readMessage = async () => {
  const validatedPayload = joi.validate(payload, joiSchema.getMessageById);

  await messageValidation.throwErrorIfMessageDoesNotExistInContext(validatedPayload.id, validatedPayload.workspace, validatedPayload.conversation);

  await messageRepository.updateMessageById(validatedPayload.id, { deletedAt: new Date(), isDeleted: true });

  return { deletedId: validatedPayload.id };
};

exports.deleteMessage = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getMessageById);

  await messageValidation.throwErrorIfMessageDoesNotExistInContext(validatedPayload.id, validatedPayload.workspace, validatedPayload.conversation);

  await messageRepository.updateMessageById(validatedPayload.id, { deletedAt: new Date(), isDeleted: true });

  return { deletedId: validatedPayload.id };
};
