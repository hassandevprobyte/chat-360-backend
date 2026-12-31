const Boom = require("@hapi/boom");

// Config
const redis = require("../../config/redis");

// Messages
const { MESSAGE: message } = require("../../common/constants");

// Environment Variables
const { env } = require("../../config");

exports.throwErrorIfTokenDoesNotExist = async (key) => {
  const data = await redis.getKey({ key });

  if (!data) {
    throw Boom.notFound(message.error.token.notFound);
  }

  return data;
};

exports.throwErrorIfTokenIsExpired = async (key) => {
  const ttl = await redis.getTtl({ key });

  if (ttl <= 0) {
    throw Boom.conflict(message.error.token.expired);
  }

  return ttl;
};

exports.throwErrorIfTokenisInvalid = (isValid) => {
  if (!isValid) {
    throw Boom.conflict(message.error.token.invalid);
  }
};

exports.throwErrorIfTokenMaxResendCountReached = (token) => {
  if (token.resendCount >= token.maxResendCount) {
    throw Boom.conflict(message.error.token.maxResendReached);
  }
};

exports.throwErrorIfTokenIsNotCoolDown = async (key, expiresIn) => {
  const ttl = await redis.getTtl({ key });

  if (ttl <= 0) return;

  const elapsedTime = expiresIn - ttl;

  if (elapsedTime < expiresIn) {
    throw Boom.tooManyRequests(message.error.token.notCoolDown(Math.ceil(expiresIn - elapsedTime)));
  }
};

exports.throwErrorIfTokenMaxAttamptsReached = (token) => {
  if (token.attempts >= token.maxAttempts) {
    throw Boom.conflict(message.error.token.maxAttemptsReached);
  }
};
