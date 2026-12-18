const lodash = require("lodash");

// Repositories
const conversationRepository = require("./conversation.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./conversation.schema");
const conversationValidation = require("./conversation.validation");
const websiteValidation = require("../website/website.validation");
const widgetValidation = require("../widget/widget.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const visitorValidation = require("../visitor/visitor.validation");
const userValidation = require("../user/user.validation");
const membershipValidation = require("../membership/membership.validation");
const tagValidation = require("../tag/tag.validation");
const messageValidation = require("../message/message.validation");

// Helpers
const conversationHelpers = require("./conversation.helper");

// Commons
const { STATUSES } = require("../../common/constants");
const sanitize = require("../../common/utils/sanitize");
const { idEquals } = require("../../common/utils/objectId");

exports.getAllConversations = async (filters) => {
  return conversationRepository.getAllConversations(filters);
};

exports.getConversationsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [conversations, totalCount] = await Promise.all([
    conversationRepository.getConversationsWithPagination(filters, offset, pageSize, sort),
    conversationRepository.getConversationsCount(filters),
  ]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: conversations, meta };
};

exports.getConversationById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getConversationById);

  return conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.getOrCreateConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createConversation);

  const existingConversation = await conversationRepository.getConversationByVisitorIdAndWorkspaceId(validatedPayload.workspace, validatedPayload.visitor);
  if (existingConversation) {
    return { conversation: existingConversation, created: false };
  }

  const conversation = await exports.createConversation(payload);
  return { conversation, created: true };
};

exports.createConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createConversation);

  await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website),
  ]);

  if (validatedPayload.visitor) {
    await visitorValidation.throwErrorIfVisitorDoesNotExistInContext(validatedPayload.visitor, validatedPayload.workspace, validatedPayload.website, validatedPayload.widget);
  }

  if (validatedPayload.assignedTo) {
    await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.assignedTo);
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.assignedTo, validatedPayload.workspace);
    validatedPayload.assignedAt = new Date();
  }

  if (validatedPayload.firstAgentReplyBy) {
    await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.firstAgentReplyBy);
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.firstAgentReplyBy, validatedPayload.workspace);
  }

  if (validatedPayload.closedBy) {
    await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.closedBy);
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.closedBy, validatedPayload.workspace);
  }

  if (validatedPayload.subject) {
    validatedPayload.subject = sanitize.cleanText(validatedPayload.subject);
  }

  if (validatedPayload.startedPage) {
    validatedPayload.startedPage = sanitize.safePageUrl(validatedPayload.startedPage);
  }

  if (validatedPayload.tags.length) {
    await tagValidation.throwErrorIfTagDoesNotExistInContextOfWorkspace(validatedPayload.tags, validatedPayload.workspace);
  }

  return conversationRepository.createConversation(validatedPayload);
};

exports.updateConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateConversation);

  const existingConversation = await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
  const updatePayload = {};

  const now = new Date();
  if (validatedPayload.assignedTo !== undefined) {
    const currentAssignedTo = existingConversation?.assignedTo ? String(existingConversation.assignedTo._id || existingConversation.assignedTo) : null;

    const newAssignedTo = validatedPayload.assignedTo ? String(validatedPayload.assignedTo) : null;

    if (newAssignedTo !== currentAssignedTo) {
      if (newAssignedTo) {
        await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.assignedBy, String(existingConversation.workspace._id));
        await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(newAssignedTo, String(existingConversation.workspace._id));

        updatePayload.assignedTo = newAssignedTo;
        updatePayload.assignedBy = validatedPayload.assignedBy;
        updatePayload.assignedAt = now;
      } else {
        updatePayload.assignedTo = null;
        updatePayload.assignedBy = null;
        updatePayload.assignedAt = null;
      }
    }
  }

  if (validatedPayload.status && validatedPayload.status !== existingConversation?.status) {
    updatePayload.status = validatedPayload.status;

    if (validatedPayload.status === STATUSES.CONVERSATION.OPEN) {
      updatePayload.reopenedAt = now;
    }
  }

  if (validatedPayload.priority && validatedPayload.priority !== existingConversation?.priority) {
    updatePayload.priority = validatedPayload.priority;
  }

  if (validatedPayload.subject && validatedPayload.subject !== existingConversation?.subject) {
    updatePayload.subject = sanitize.cleanText(validatedPayload.subject);
  }

  if (validatedPayload.tags && !lodash.isEqual(validatedPayload.tags, existingConversation?.tags)) {
    await tagValidation.throwErrorIfAnyTagDoesNotExistInContextOfWorkspace(validatedPayload.tags, String(existingConversation?.workspace?._id));
    updatePayload.tags = validatedPayload.tags;
  }

  if (validatedPayload.lastMessage && validatedPayload.lastMessage !== String(existingConversation?.lastMessage?._id)) {
    await messageValidation.throwErrorIfMessageDoesNotExistInContext(validatedPayload.lastMessage, String(existingConversation?.workspace?._id), String(existingConversation?._id));

    updatePayload.lastMessage = validatedPayload.lastMessage;
  }

  if (validatedPayload.lastMessageAt && validatedPayload.lastMessageAt !== existingConversation?.lastMessageAt) {
    updatePayload.lastMessageAt = validatedPayload.lastMessageAt;
  }

  if (validatedPayload.firstResponseAt && validatedPayload.firstResponseAt !== existingConversation?.firstResponseAt) {
    updatePayload.firstResponseAt = validatedPayload.firstResponseAt;
  }

  if (validatedPayload.firstAgentReplyBy && validatedPayload.firstAgentReplyBy !== existingConversation?.firstAgentReplyBy) {
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.firstAgentReplyBy, String(existingConversation?.workspace?._id));

    updatePayload.firstAgentReplyBy = validatedPayload.firstAgentReplyBy;
  }

  if (validatedPayload.closedBy && validatedPayload.closedBy !== String(existingConversation?.closedBy?._id)) {
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.closedBy, String(existingConversation?.workspace?._id));

    updatePayload.closedBy = validatedPayload.closedBy;
    updatePayload.closedAt = now;
  }

  if (validatedPayload.closedAt && validatedPayload.closedAt !== existingConversation?.closedAt) {
    updatePayload.closedAt = now;
  }

  if (validatedPayload.messageCount && validatedPayload.messageCount !== existingConversation?.messageCount) {
    updatePayload.messageCount = validatedPayload.messageCount;
  }

  if (validatedPayload.visitorUnreadCount && validatedPayload.visitorUnreadCount !== existingConversation?.visitorUnreadCount) {
    updatePayload.visitorUnreadCount = validatedPayload.visitorUnreadCount;
  }

  if (validatedPayload.agentUnreadCount && validatedPayload.agentUnreadCount !== existingConversation?.agentUnreadCount) {
    updatePayload.agentUnreadCount = validatedPayload.agentUnreadCount;
  }

  if (validatedPayload.visitorLastReadAt && validatedPayload.visitorLastReadAt !== existingConversation?.visitorLastReadAt) {
    updatePayload.visitorLastReadAt = validatedPayload.visitorLastReadAt;
  }

  if (validatedPayload.agentLastReadAt && validatedPayload.agentLastReadAt !== existingConversation?.agentLastReadAt) {
    updatePayload.agentLastReadAt = validatedPayload.agentLastReadAt;
  }

  if (validatedPayload.startedPage && validatedPayload.startedPage !== existingConversation?.startedPage) {
    updatePayload.startedPage = validatedPayload.startedPage;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingConversation?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingConversation;

  const conversation = await conversationRepository.updateConversationById(validatedPayload.id, updatePayload);

  if (updatePayload.assignedTo !== undefined) {
    if (conversation.assignedTo) {
      await conversationHelpers.announceAssignment({
        conversation,
        workspace: existingConversation?.workspace,
        implicit: false,
      });
    } else {
      await conversationHelpers.announceUnassignedConversation({
        conversation,
        workspace: existingConversation?.workspace,
        message: `A conversation is open to claim in ${existingConversation?.workspace?.title || "a"} workspace.`,
      });
    }
  }

  return conversation;
};

exports.unassignConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createConversation);

  await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.user, validatedPayload.workspace);
  const conversation = await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  conversationValidation.throwErrorIfConversationIsUnassigned(conversation);

  const updatePayload = {
    assignedTo: null,
    assignedAt: null,
  };
  const updatedConversation = await conversationRepository.updateConversationById(validatedPayload.id, updatePayload);

  emitters.toWorkspace(validatedPayload.workspace, SOCKET_EVENTS.CONVERSATION_UPDATED, {
    conversationId: String(validatedPayload.id),
    conversation: updatedConversation,
    unassigned: true,
  });

  await conversationHelpers.announceUnassignedConversation({
    workspace: updatedConversation?.workspace,
    conversation: updatedConversation,
    website: updatedConversation.website,
    visitor: updatedConversation.visitor,
    preview: null,
  });

  return updatedConversation;
};

exports.deleteConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getConversationById);

  await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await conversationRepository.deleteConversationById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
