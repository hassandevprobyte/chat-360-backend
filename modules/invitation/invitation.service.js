const Boom = require("@hapi/boom");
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

// Helpers
const emailHelpers = require("../../common/helpers/emailHelpers");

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
  await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.invitedBy);
  await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.invitedBy, validatedPayload.workspace);

  const token = generators.generateRandomToken({ prefix: "invite", bytes: 16, encoding: "base64url" });

  validatedPayload.tokenHash = hashing.hash(token);
  validatedPayload.expiresAt = new Date(Date.now() + env.INVITATION.EXPIRES_IN * 60 * 1000);

  const invitation = invitationRepository.createInvitation(validatedPayload);
  const acceptUrl = `${env.APP_URL}/${workspace.slug}/invitations/accept?invitation=${token}`;
  const revokeUrl = `${env.APP_URL}/${workspace.slug}/invitations/revoke?invitation=${token}`;

  const smtp = {
    host: env.SMTP.HOST,
    port: env.SMTP.PORT,
    user: env.SMTP.USER,
    pass: env.SMTP.PASSWORD,
  };

  const emailMessage = {
    to: validatedPayload.email,
    from: smtp.user,
    subject: `Invitation to join ${workspace.title}`,
    html: `
      <p>Hey ${validatedPayload.email.split("@")[0] || "there"},</p>
      <p>You have been invited to join <strong>${workspace.title}</strong>.</p>
      <p>Please click the link below to accept your invitation:</p>
      <p><a href="${acceptUrl}">Accept Invitation</a></p>
      <p><a href="${revokeUrl}">Revoke Invitation</a></p>
      <p>This invitation will expire in 5 days.</p>
      <p>Best regards,<br>${env.APP_NAME} Team</p>
    `,
    priority: "high",
    headers: {
      Importance: "high",
      Priority: "urgent",
      "X-Priority": "1",
      "X-MSMail-Priority": "High",
    },
    messageId: `<${Date.now()}-${invitation._id}@${smtp.host}>`,
    date: new Date(),
  };

  await emailHelpers.sendMail(emailMessage, smtp);

  return invitation;
};

exports.acceptInvitation = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.acceptInvitation);
  const tokenHash = hashing.hash(validatedPayload.token);

  const [invitation, user] = await Promise.all([
    invitationValidation.throwErrorIfInvitationTokenHashDoesNotExist(tokenHash),
    userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user),
  ]);

  invitationValidation.throwErrorIfEmailIsIncorrect(user.email, invitation.email);

  const membershipPayload = {
    workspace: invitation?.workspace?._id,
    user: user?._id,
    role: invitation?.role,
    joinedAt: new Date(),
    invitedBy: invitation?.invitedBy?._id,
  };

  const membership = await membershipService.createMembership(membershipPayload);

  await invitationRepository.updateInvitationById(invitation._id, {
    status: STATUSES.INVITATION.ACCEPTED,
    acceptedAt: new Date(),
  });

  return membership;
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
