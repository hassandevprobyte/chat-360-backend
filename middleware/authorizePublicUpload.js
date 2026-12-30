const Boom = require("@hapi/boom");

// Commons
const { MESSAGE } = require("../common/constants");

module.exports = (req, res, next) => {
  if (!req.context?.widget?.settings?.fileUploadEnabled) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  next();
};
