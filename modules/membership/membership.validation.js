const Boom = require("@hapi/boom");

// Repositories
const membershipRepository = require("./membership.repository");

// Constants
const { MESSAGE: message } = require("../../common/constants");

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
