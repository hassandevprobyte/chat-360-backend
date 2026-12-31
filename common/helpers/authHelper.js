const Boom = require("@hapi/boom");
const jwt = require("jsonwebtoken");

// Environment Variables
const env = require("../../config/env");

// Commons
const { MESSAGE } = require("../constants");
const generators = require("../generators");

exports.signToken = ({ payload, secret, expiresIn, issuer = env.APP_NAME, audience, subject, type }) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !secret || !expiresIn || !audience || !subject || !type) {
    throw Boom.badRequest(MESSAGE.error.auth.invalidTokenPayload);
  }

  return jwt.sign(
    {
      ...payload,
      type,
    },
    secret,
    {
      algorithm: env.JWT.SIGNATURE_ALGORITHM,
      expiresIn,
      issuer,
      audience,
      subject,
      jwtid: generators.generateRandomToken({ prefix: "jwt", bytes: 32 }),
    },
  );
};

exports.verifyToken = ({ token, secret, issuer = env.APP_NAME, audience, type }) => {
  if (!token || !secret || !audience || !type) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: [env.JWT.SIGNATURE_ALGORITHM],
      issuer,
      audience,
      clockTolerance: 5,
    });

    if (typeof payload !== "object" || !payload || payload.type !== type || !payload.sub || !payload.jti || !payload.iat || !payload.exp) {
      throw Boom.badRequest(MESSAGE.error.auth.forbidden);
    }

    return payload;
  } catch (err) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }
};
