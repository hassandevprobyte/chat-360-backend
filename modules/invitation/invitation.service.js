const lodash = require("lodash");

// Services
const membershipService = require("../membership/membership.service");

// Repositories
const invitationRepository = require("./invitation.repository");

// Validators
const joi = require("../../config/joi");
const joiSchema = require("./invitation.schema");
const invitationValidation = require("./invitation.validation");
const userValidation = require("../user/user.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const membershipValidation = require("../membership/membership.validation");

// Services
const emailService = require("../../services/email/email.service");

// Environment Variables
const env = require("../../config/env");

// Commons
const generators = require("../../common/generators");
const hashing = require("../../common/utils/hashing");
const { STATUSES } = require("../../common/constants");

exports.getAllInvitations = async (filters) => {
  return invitationRepository.getAllInvitations(filters);
};

exports.getInvitationsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [invitations, totalCount] = await Promise.all([
    invitationRepository.getInvitationsWithPagination(filters, offset, pageSize, sort),
    invitationRepository.getInvitationsCount(filters),
  ]);

  const meta = {
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    page,
    pageSize,
  };

  return { data: invitations, meta };
};

exports.getInvitationById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getInvitationById);

  return invitationValidation.throwErrorIfInvitationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createInvitation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createInvitation);

  const workspace = await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  const inviter = await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.invitedBy);
  await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.invitedBy, validatedPayload.workspace);

  const token = generators.generateRandomToken({ prefix: "invite", bytes: 16, encoding: "base64url" });

  validatedPayload.tokenHash = hashing.hash(token);
  validatedPayload.expiresAt = new Date(Date.now() + env.INVITATION.EXPIRES_IN * 60 * 1000);

  const invitation = await invitationRepository.createInvitation(validatedPayload);

  await emailService.sendWorkspaceInvitation({
    email: validatedPayload.email,
    workspace,
    inviter,
    invitationUrl: `${env.APP_URL}/${workspace.slug}/invitations/accept?token=${token}`,
    expiresIn: env.INVITATION.EXPIRES_IN,
  });

  // Read back so the token hash is never returned
  return invitationRepository.getInvitationById(invitation._id);
};

exports.acceptInvitation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.acceptInvitation);
  const tokenHash = hashing.hash(validatedPayload.token);

  const [invitation, user] = await Promise.all([
    invitationValidation.throwErrorIfInvitationTokenHashDoesNotExist(tokenHash),
    userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user),
  ]);

  invitationValidation.throwErrorIfEmailIsIncorrect(user?.email, invitation?.email);

  const now = new Date();

  const membershipPayload = {
    workspace: invitation?.workspace?._id,
    user: user?._id,
    role: invitation?.role,
    joinedAt: now,
    invitedBy: invitation?.invitedBy?._id,
  };

  const membership = await membershipService.createMembership(membershipPayload);

  return invitationRepository.updateInvitationById(invitation._id, {
    status: STATUSES.INVITATION.ACCEPTED,
    acceptedAt: now,
  });
};

exports.revokeInvitation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.revokeInvitation);
  const tokenHash = hashing.hash(validatedPayload.token);

  const [invitation, user] = await Promise.all([
    invitationValidation.throwErrorIfInvitationTokenHashDoesNotExist(tokenHash),
    userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user),
  ]);

  invitationValidation.throwErrorIfEmailIsIncorrect(user.email, invitation.email);

  return invitationRepository.updateInvitationById(invitation._id, {
    status: STATUSES.INVITATION.REVOKED,
    revokedAt: new Date(),
  });
};

exports.updateInvitation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateInvitation);

  const existingInvitation = await invitationValidation.throwErrorIfInvitationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  const updatePayload = {};

  if (validatedPayload.status && validatedPayload.status !== existingInvitation?.status) {
    updatePayload.status = validatedPayload.status;
  }

  if (validatedPayload.expiresAt && validatedPayload.expiresAt !== existingInvitation?.expiresAt) {
    updatePayload.expiresAt = validatedPayload.expiresAt;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingInvitation?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingInvitation;

  return invitationRepository.updateInvitationById(validatedPayload.id, updatePayload);
};

exports.deleteInvitation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getInvitationById);

  await invitationValidation.throwErrorIfInvitationDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await invitationRepository.deleteInvitationById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
