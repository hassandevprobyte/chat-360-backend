const Boom = require("@hapi/boom");

// Repositories
const membershipRepository = require("./membership.repository");

// Constants
const { MESSAGE: message, WORKSPACE_ROLES } = require("../../common/constants");

exports.throwErrorIfMembershipDoesNotExistInContextOfWorkspace = async (membershipId, workspaceId) => {
  const membership = await membershipRepository.getMembershipByIdAndWorkspaceId(membershipId, workspaceId);

  if (!membership) {
    throw Boom.notFound(message.error.membership.notFound);
  }

  return membership;
};

exports.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace = async (userId, workspaceId) => {
  const membership = await membershipRepository.getMembershipByuserIdAndWorkspaceId(userId, workspaceId);

  if (!membership) {
    throw Boom.notFound(message.error.membership.notFound);
  }

  return membership;
};

exports.throwErrorIfMembershipUserExistsInContextOfWorkspace = async (userId, workspaceId) => {
  const membership = await membershipRepository.getMembershipByuserIdAndWorkspaceId(userId, workspaceId);

  if (membership) {
    throw Boom.notFound(message.error.membership.alreadyExists);
  }
};

exports.throwErrorIfMembershipOfLastWorkspaceOwnerIsBeingDeleted = async (workspaceId) => {
  const memberships = await membershipRepository.getMembershipsCount({ workspace: workspaceId, role: WORKSPACE_ROLES.OWNER });

  if (memberships.length <= 1) {
    throw Boom.badRequest(message.error.membership.lastOwner);
  }
};
