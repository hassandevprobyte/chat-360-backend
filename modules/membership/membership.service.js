const lodash = require("lodash");

// Repositories
const membershipRepository = require("./membership.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./membership.schema");
const membershipValidation = require("./membership.validation");
const workspaceValidation = require("../workspace/workspace.validation");

exports.getAllMemberships = async (filters) => {
  return membershipRepository.getAllMemberships(filters);
};

exports.getMembershipsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [memberships, totalCount] = await Promise.all([
    membershipRepository.getMembershipsWithPagination(filters, offset, pageSize, sort),
    membershipRepository.getMembershipsCount(filters),
  ]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: memberships, meta };
};

exports.getMembershipById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getMembershipById);

  return membershipValidation.throwErrorIfMembershipDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createMembership = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createMembership);

  await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    membershipValidation.throwErrorIfMembershipUserExistsInContextOfWorkspace(validatedPayload.user, validatedPayload.workspace),
  ]);

  if (validatedPayload.invitedBy) {
    await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.invitedBy, validatedPayload.workspace);
  }

  return membershipRepository.createMembership(validatedPayload);
};

exports.updateMembership = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateMembership);

  const existingMembership = await membershipValidation.throwErrorIfMembershipDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
  const updatePayload = {};

  if (validatedPayload.role && validatedPayload.role !== existingMembership?.role) {
    updatePayload.role = validatedPayload.role;
  }

  if (validatedPayload.status && validatedPayload.status !== existingMembership?.status) {
    updatePayload.status = validatedPayload.status;
  }

  if (validatedPayload.isActive && validatedPayload.isActive !== existingMembership?.isActive) {
    updatePayload.isActive = validatedPayload.isActive;
  }

  if (validatedPayload.joinedAt && validatedPayload.joinedAt !== existingMembership?.joinedAt) {
    updatePayload.joinedAt = validatedPayload.joinedAt;
  }

  if (!Object.keys(updatePayload).length) return existingMembership;

  return membershipRepository.updateMembershipById(validatedPayload.id, updatePayload);
};

exports.deleteMembership = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getMembershipById);

  await membershipValidation.throwErrorIfMembershipDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await membershipRepository.deleteMembershipById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
