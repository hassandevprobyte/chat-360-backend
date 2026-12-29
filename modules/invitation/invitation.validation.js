const Boom = require("@hapi/boom");

// Respositories
const invitationRepository = require("./invitation.repository");

// Constants
const { MESSAGE, STATUSES } = require("../../common/constants");

exports.throwErrorIfInvitationDoesNotExistInContextOfWorkspace = async (invitationId, workspaceId) => {
  const invitation = await invitationRepository.getInvitationByIdAndWorkspaceId(invitationId, workspaceId);

  if (!invitation || invitation.status !== STATUSES.INVITATION.PENDING || invitation.expiresAt < new Date()) {
    throw Boom.notFound(MESSAGE.error.invitation.notFound);
  }

  return invitation;
};

exports.throwErrorIfInvitationEmailExistInContextOfWorkspace = async (email, workspaceId) => {
  const invitations = await invitationRepository.getInvitationsByEmailAndWorkspaceId(email, workspaceId);

  const exists = invitations.some((invitation) => invitation.status === STATUSES.INVITATION.PENDING && invitation.expiresAt > new Date());

  if (exists) {
    throw Boom.conflict(MESSAGE.error.invitation.alreadyExists);
  }

  return invitations;
};

exports.throwErrorIfInvitationTokenHashDoesNotExist = async (tokenHash) => {
  const invitation = await invitationRepository.getInvitationByTokenHash(tokenHash);

  if (!invitation || invitation.status !== STATUSES.INVITATION.PENDING || invitation.revokedAt || invitation.expiresAt <= new Date()) {
    throw Boom.badRequest(MESSAGE.error.invitation.notFound);
  }

  return invitation;
};

exports.throwErrorIfEmailIsIncorrect = (userEmail, invitationEmail) => {
  if (userEmail !== invitationEmail) {
    throw Boom.forbidden(MESSAGE.error.invitation.invalidEmail);
  }

  return true;
};
