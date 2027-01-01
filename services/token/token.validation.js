const Boom = require("@hapi/boom");

// Config
const redis = require("../../config/redis");

// Commons
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfTokenIsNotCoolDown = async (key, expiresIn) => {
  const ttl = await redis.getTtl({ key });

  if (ttl <= 0) return;

  const elapsedTime = expiresIn - ttl;

  if (elapsedTime < expiresIn) {
    throw Boom.tooManyRequests(MESSAGE.error.token.notCoolDown(Math.ceil(expiresIn - elapsedTime)));
  }
};

exports.throwErrorIfTokenDoesNotExist = async (key) => {
  const data = await redis.getKey({ key });

  if (!data) {
    throw Boom.notFound(MESSAGE.error.token.notFound);
  }

  return data;
};

exports.throwErrorIfTokenIsExpired = async (key) => {
  const ttl = await redis.getTtl({ key });

  if (ttl <= 0) {
    throw Boom.conflict(MESSAGE.error.token.expired);
  }

  return ttl;
};

exports.throwErrorIfTokenisInvalid = (isValid) => {
  if (!isValid) {
    throw Boom.conflict(MESSAGE.error.token.invalid);
  }
};

exports.throwErrorIfTokenMaxResendCountReached = (token) => {
  if (token.resendCount >= token.maxResendCount) {
    throw Boom.conflict(MESSAGE.error.token.maxResendReached);
  }
};

exports.throwErrorIfTokenMaxAttamptsReached = (token) => {
  if (token.attempts >= token.maxAttempts) {
    throw Boom.conflict(MESSAGE.error.token.maxAttemptsReached);
  }
};
