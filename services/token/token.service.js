// Validations
const joi = require("../../config/joi");
const joiSchema = require("./token.schema");
const tokenValidation = require("./token.validation");

// Configs
const redis = require("../../config/redis");

// Commons
const generators = require("../../common/generators");
const hashing = require("../../common/utils/hashing");

exports.createToken = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createToken);

  const key = `${validatedPayload.type}:${validatedPayload.key}`;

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

  await redis.setKey({
    key: `${validatedPayload.type}:lookup:${tokenHash}`,
    value: key,
    expiresIn: validatedPayload.expiresIn,
  });

  return token;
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

exports.verifyToken = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.verifyToken);

  const tokenHash = hashing.hash(validatedPayload.token);

  const lookupKey = `${validatedPayload.type}:lookup:${tokenHash}`;

  const key = await redis.getKey({ key: lookupKey });

  if (!key) {
    tokenValidation.throwErrorIfTokenisInvalid(false);
  }

  const existingToken = await tokenValidation.throwErrorIfTokenDoesNotExist(key);

  const ttl = await tokenValidation.throwErrorIfTokenIsExpired(key);

  tokenValidation.throwErrorIfTokenMaxAttamptsReached(existingToken);

  const isValid = hashing.compare(validatedPayload.token, existingToken.hash);

  if (isValid) {
    await Promise.all([redis.deleteKey({ key }), redis.deleteKey({ key: lookupKey })]);

    return true;
  }

  existingToken.attempts += 1;

  await redis.setKey({
    key,
    value: existingToken,
    expiresIn: ttl,
  });

  tokenValidation.throwErrorIfTokenisInvalid(isValid);
};
