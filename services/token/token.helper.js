const Boom = require("@hapi/boom");

// Commons
const encryption = require("../../common/utils/encryption");

exports.getTokenKey = (type, key) => {
  return `token:${type}:${key}`;
};

exports.decryptToken = (token) => {
  let decryptedToken;

  try {
    decryptedToken = encryption.decrypt(token);
  } catch (error) {
    throw Boom.badRequest("Invalid token");
  }

  if (typeof decryptedToken !== "string") {
    throw Boom.badRequest("Invalid token");
  }

  const [plainToken, type, key, ...rest] = decryptedToken.split(":");

  if (!plainToken || !type || !key || rest.length) {
    throw Boom.badRequest("Invalid token");
  }

  return {
    token: plainToken,
    type,
    key,
  };
};
