// Validations
const joi = require("../../config/joi");
const joiSchema = require("./token.schema");
const tokenValidation = require("./token.validation");

// Helpers
const tokenHelpers = require("./token.helper");

// Configs
const redis = require("../../config/redis");

// Commons
const generators = require("../../common/generators");
const hashing = require("../../common/utils/hashing");
const encryption = require("../../common/utils/encryption");

exports.createToken = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createToken);

  const key = tokenHelpers.getTokenKey(validatedPayload.type, validatedPayload.key);

  await tokenValidation.throwErrorIfTokenIsNotCoolDown(key, validatedPayload.expiresIn);

  const token = generators.generateRandomToken({
    prefix: validatedPayload.type,
    bytes: validatedPayload.bytes,
  });

  const tokenHash = hashing.hash(token);

  await redis.setKey({
    key,
    value: {
      hash: tokenHash,
      attempts: 0,
      maxAttempts: validatedPayload.maxAttempts,
      resendCount: 0,
      maxResendCount: validatedPayload.maxResendCount,
    },
    expiresIn: validatedPayload.expiresIn,
  });

  return encryption.encrypt(`${token}:${validatedPayload.type}:${validatedPayload.key}`);
};

exports.verifyToken = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.verifyToken);

  const { token, type, key } = tokenHelpers.decryptToken(validatedPayload.token);

  const redisKey = tokenHelpers.getTokenKey(type, key);

  const existingToken = await tokenValidation.throwErrorIfTokenDoesNotExist(redisKey);

  await tokenValidation.throwErrorIfTokenIsExpired(redisKey);

  tokenValidation.throwErrorIfTokenMaxAttamptsReached(existingToken);

  const isValid = hashing.compare(token, existingToken.hash);

  if (!isValid) {
    existingToken.attempts += 1;

    await redis.setKey({
      key: redisKey,
      value: existingToken,
      expiresIn: await redis.getTtl({ key: redisKey }),
    });

    tokenValidation.throwErrorIfTokenisInvalid(isValid);
  }

  await redis.deleteKey({ key: redisKey });

  return { type, key };
};

exports.resendToken = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.resendToken);

  const key = `${validatedPayload.type}:${validatedPayload.key}`;

  const existingToken = await redis.getKey({ key });

  if (existingToken) {
    tokenValidation.throwErrorIfTokenMaxResendCountReached(existingToken);
    await tokenValidation.throwErrorIfTokenIsNotCoolDown(key, existingToken.expiresIn);
  }

  const token = generators.generateRandomToken({
    prefix: validatedPayload.type,
    bytes: validatedPayload.bytes,
  });

  const tokenPayload = {
    key,
    value: {
      hash: hashing.hash(token),
      attempts: 0,
      maxAttempts: existingToken?.maxAttempts ?? validatedPayload.maxAttempts,
      resendCount: (existingToken?.resendCount || 0) + 1,
    },
    expiresIn: validatedPayload.expiresIn,
  };

  await redis.setKey(tokenPayload);

  return token;
};
