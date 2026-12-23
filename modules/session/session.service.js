const lodash = require("lodash");
const crypto = require("crypto");

// Repositories
const sessionRepository = require("./session.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./session.schema");
const sessionValidation = require("./session.validation");
const userValidation = require("../user/user.validation");

// Commons
const device = require("../../common/utils/device");

exports.getAllSessions = async (filters) => {
  return sessionRepository.getAllSessions(filters);
};

exports.getSessionsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [sessions, totalCount] = await Promise.all([sessionRepository.getSessionsWithPagination(filters, offset, pageSize, sort), sessionRepository.getSessionsCount(filters)]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: sessions, meta };
};

exports.getSessionById = async (sessionId) => {
  joi.validate(sessionId, joiSchema.getSessionById);

  return sessionValidation.throwErrorIfSessionDoesNotExist(sessionId);
};

exports.createSession = async (payload, req) => {
  const validatedPayload = joi.validate(payload, joiSchema.createSession);

  await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.user);

  const ipAddress = device.getIpAddress(req);
  const { userAgent, userDevice } = device.getDeviceInfo(req);

  validatedPayload.ipAddress = ipAddress;
  validatedPayload.userAgent = userAgent;
  validatedPayload.device = userDevice;

  return sessionRepository.createSession(validatedPayload);
};

exports.updateSession = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateSession);

  const existingSession = await sessionValidation.throwErrorIfSessionDoesNotExist(validatedPayload.id);

  if (validatedPayload.tokenHash && validatedPayload.tokenHash !== existingSession?.tokenHash) {
    updatePayload.tokenHash = validatedPayload.tokenHash;
  }

  if (validatedPayload.expiresAt && validatedPayload.expiresAt !== existingSession?.expiresAt) {
    updatePayload.expiresAt = validatedPayload.expiresAt;
  }

  if (validatedPayload.revokedAt && validatedPayload.revokedAt !== existingSession?.revokedAt) {
    await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.revokedBy);
    updatePayload.revokedAt = validatedPayload.revokedAt;
    updatePayload.revokedBy = validatedPayload.revokedBy;
  }

  if (validatedPayload.revokedReason && validatedPayload.revokedReason !== existingSession?.revokedReason) {
    updatePayload.revokedReason = validatedPayload.revokedReason;
  }

  if (validatedPayload.ipAddress && validatedPayload.ipAddress !== existingSession?.ipAddress) {
    updatePayload.ipAddress = validatedPayload.ipAddress;
  }

  if (validatedPayload.userAgent && validatedPayload.userAgent !== existingSession?.userAgent) {
    updatePayload.userAgent = validatedPayload.userAgent;
  }

  if (validatedPayload.revokedAt && validatedPayload.revokedAt !== existingSession?.revokedAt) {
    updatePayload.revokedAt = validatedPayload.revokedAt;
  }

  if (validatedPayload.clientLabel && validatedPayload.clientLabel !== existingSession?.clientLabel) {
    updatePayload.clientLabel = validatedPayload.clientLabel;
  }

  if (validatedPayload.device && validatedPayload.device !== existingSession?.device) {
    updatePayload.device = validatedPayload.device;
  }

  if (validatedPayload.lastActiveAt && validatedPayload.lastActiveAt !== existingSession?.lastActiveAt) {
    updatePayload.lastActiveAt = validatedPayload.lastActiveAt;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingSession?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingSession;

  return sessionRepository.updateSessionById(validatedPayload.id, updatePayload);
};

exports.deleteSession = async (sessionId) => {
  joi.validate(sessionId, joiSchema.getSessionById);

  await sessionValidation.throwErrorIfSessionDoesNotExist(sessionId);

  await sessionRepository.deleteSessionById(sessionId);

  return { deletedId: sessionId };
};
