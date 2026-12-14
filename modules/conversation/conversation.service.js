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

  if (validatedPayload.assignedTo && validatedPayload.assignedTo !== String(existingConversation?.assignedTo?._id)) {
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.assignedTo, String(existingConversation?.workspace?._id));

    updatePayload.assignedTo = validatedPayload.assignedTo;
    updatePayload.assignedAt = new Date();
  }

  if (validatedPayload.status && validatedPayload.status !== existingConversation?.status) {
    updatePayload.status = validatedPayload.status;

    if (validatedPayload.status === STATUSES.CONVERSATION.OPEN) {
      updatePayload.reopenedAt = new Date();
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
    await messageValidation.throwErrorIfMessageDoesNotExistInContext(
      validatedPayload.lastMessage,
      String(existingConversation?.workspace?._id),
      String(existingConversation?.conversation?._id),
    );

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

  if (validatedPayload.closedBy && validatedPayload.closedBy !== existingConversation?.closedBy) {
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.closedBy, String(existingConversation?.workspace?._id));

    updatePayload.closedBy = validatedPayload.closedBy;
    updatePayload.closedAt = new Date();
  }

  if (validatedPayload.messageCount && validatedPayload.messageCount !== existingConversation?.messageCount) {
    updatePayload.messageCount = validatedPayload.messageCount;
  }

  if (validatedPayload.visitorUnreadCount && validatedPayload.visitorUnreadCount !== existingConversation?.visitorUnreadCount) {
    updatePayload.visitorUnreadCount = validatedPayload.visitorUnreadCount;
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

  return conversationRepository.updateConversationById(validatedPayload.id, updatePayload);
};

exports.claimConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createConversation);

  const user = await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user);
  const workspace = await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.user, validatedPayload.workspace);
  const conversation = await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  if (idEquals(conversation.assignedTo?._id, user?._id)) {
    return conversation;
  }

  conversationValidation.throwErrorIfConversationIsClaimed(conversation);

  const updatePayload = {
    assignedTo: validatedPayload.user,
    assignedAt: new Date(),
  };

  const claimedConversation = await conversationRepository.updateConversationById(validatedPayload.id, updatePayload);

  await conversationHelpers.announceAssignment({
    workspace,
    conversation: claimedConversation,
    assignee: null,
    assignedTo: claimedConversation?.assignedTo?._id,
    implicit: false,
  });

  return claimedConversation;
};

exports.assignConversation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createConversation);

  await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user);
  await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.assignee);
  await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.user, validatedPayload.workspace);
  await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  conversationValidation.throwErrorIfConversationIsAssigned(conversation);

  const updatePayload = {
    assignedTo: validatedPayload.user,
    assignedAt: new Date(),
  };
  const conversation = await conversationRepository.updateConversationById(validatedPayload.id, updatePayload);

  await conversationHelpers.announceAssignment({
    workspace: String(conversation?.workspace?._id),
    conversation,
    assignee: validatedPayload.assignee,
    assignedTo: validatedPayload.user,
    implicit: false,
  });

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
