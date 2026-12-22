const Boom = require("@hapi/boom");

// Validations
const conversationValidation = require("./conversation.validation");
const membershipValidation = require("../membership/membership.validation");

// Constants
const { MESSAGE, PLATFORM_ROLES, WORKSPACE_ROLES } = require("../../common/constants");

exports.scope = async (authUser, workspaceId) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  if (authUser.role === PLATFORM_ROLES.SUPER_ADMIN) {
    return workspaceId ? { workspace: workspaceId } : {};
  }

  const membership = await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(String(authUser?._id), workspaceId);

  switch (membership?.role) {
    case WORKSPACE_ROLES.OWNER:
    case WORKSPACE_ROLES.ADMIN:
    case WORKSPACE_ROLES.SUPERVISOR:
      return true;

    case WORKSPACE_ROLES.AGENT:
    case WORKSPACE_ROLES.VIEWER:
      return {
        assignedTo: authUser._id,
      };

    default:
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};

exports.authorizeByScope = async (authUser, workspaceId, conversationId) => {
  if (!authUser) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  const conversation = await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(conversationId, workspaceId);

  if (authUser.role === PLATFORM_ROLES.SUPER_ADMIN) {
    return true;
  }

  const membership = await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(String(authUser?._id), workspaceId);

  switch (membership?.role) {
    case WORKSPACE_ROLES.OWNER:
    case WORKSPACE_ROLES.ADMIN:
    case WORKSPACE_ROLES.SUPERVISOR:
      return true;

    case WORKSPACE_ROLES.AGENT:
    case WORKSPACE_ROLES.VIEWER:
      if (String(conversation.assignedTo?._id) === String(authUser._id)) {
        return true;
      }

    default:
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }
};
