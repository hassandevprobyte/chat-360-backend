const Boom = require("@hapi/boom");
const mongoose = require("mongoose");

const isObjectId = (value) => mongoose.Types.ObjectId.isValid(String(value)) && /^[a-f\d]{24}$/i.test(String(value));

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

function requireObjectId(value, resourceName = "Resource") {
  if (!isObjectId(value)) throw Boom.notFound(`${resourceName} not found`);
  return toObjectId(value);
}

const idEquals = (a, b) => String(a || "") === String(b || "") && Boolean(a) && Boolean(b);

module.exports = { isObjectId, toObjectId, requireObjectId, idEquals };
