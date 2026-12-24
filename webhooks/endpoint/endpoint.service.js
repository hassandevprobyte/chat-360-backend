const lodash = require("lodash");

// Repositories
const endpointRepository = require("./endpoint.repository");

// Validators
const joi = require("../../config/joi");
const joiSchema = require("./endpoint.schema");
const endpointValidation = require("./endpoint.validation");
const userValidation = require("../user/user.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const membershipValidation = require("../membership/membership.validation");

// Environment Variables
const env = require("../../config/env");

exports.getAllEndpoints = async (filters) => {
  return endpointRepository.getAllEndpoints(filters);
};

exports.getEndpointsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [endpoints, totalCount] = await Promise.all([
    endpointRepository.getEndpointsWithPagination(filters, offset, pageSize, sort),
    endpointRepository.getEndpointsCount(filters),
  ]);

  const meta = {
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    page,
    pageSize,
  };

  return { data: endpoints, meta };
};

exports.getEndpointById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getEndpointById);

  return endpointValidation.throwErrorIfEndpointDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createEndpoint = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createEndpoint);

  const workspace = await workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace);
  await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.invitedBy);
  await membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.invitedBy, validatedPayload.workspace);

  const token = generators.generateRandomToken({ prefix: "invite", bytes: 16, encoding: "base64url" });

  validatedPayload.tokenHash = hashing.hash(token);
  validatedPayload.expiresAt = new Date(Date.now() + env.ENDPOINT.EXPIRES_IN * 60 * 1000);

  return endpoint;
};

exports.updateEndpoint = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateEndpoint);

  const existingEndpoint = await endpointValidation.throwErrorIfEndpointDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  const updatePayload = {};

  if (validatedPayload.status && validatedPayload.status !== existingEndpoint?.status) {
    updatePayload.status = validatedPayload.status;
  }

  if (validatedPayload.expiresAt && validatedPayload.expiresAt !== existingEndpoint?.expiresAt) {
    updatePayload.expiresAt = validatedPayload.expiresAt;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingEndpoint?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingEndpoint;

  return endpointRepository.updateEndpointById(validatedPayload.id, updatePayload);
};

exports.deleteEndpoint = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getEndpointById);

  await endpointValidation.throwErrorIfEndpointDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await endpointRepository.deleteEndpointById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
