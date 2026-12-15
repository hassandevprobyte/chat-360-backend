const crypto = require("crypto");

// Environment variables
const env = require("../../config/env");

const HASHING_KEY = env.HASHING.KEY;
const HASHING_ALGORITHM = env.HASHING.ALGORITHM;

exports.hash = (plainText) => {
  if (plainText == null) return null;

  return crypto.createHmac(HASHING_ALGORITHM, HASHING_KEY).update(String(plainText), "utf8").digest("hex");
};

exports.compare = (plainText, hashedText) => {
  if (plainText == null || typeof hashedText !== "string") {
    return false;
  }

  const originalBuffer = Buffer.from(exports.hash(plainText), "hex");
  const hashedBuffer = Buffer.from(hashedText, "hex");

  if (originalBuffer.length !== hashedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(originalBuffer, hashedBuffer);
};
