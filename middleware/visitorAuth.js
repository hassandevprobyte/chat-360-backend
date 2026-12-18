const Boom = require("@hapi/boom");
const asyncHandler = require("express-async-handler");

// Validations
const visitorValidation = require("../modules/visitor/visitor.validation");

// Helpers
const widgetHelpers = require("../modules/widget/widget.helper");
const visitorHelpers = require("../modules/visitor/visitor.helper");

// Environment Variables
const env = require("../config/env");

// Commons
const { MESSAGE } = require("../common/constants");

const visitorAuth = asyncHandler(async (req, res, next) => {
  try {
    const accessToken = req.header("x-visitor-token");

    if (!accessToken) {
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
    }

    const payload = visitorHelpers.verifyVisitorToken(accessToken);

    const { workspace, website, widget } = await widgetHelpers.resolveByIds(payload);

    widgetHelpers.assertOriginAllowed(website, req);

    const visitor = await visitorValidation.throwErrorIfVisitorDoesNotExistInContext(payload.sub, workspace._id, website._id, widget._id);

    if (visitor.anonymousId !== payload.aid) {
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
    }

    req.context = {
      workspace,
      website,
      widget,
      visitor,
    };

    return next();
  } catch (error) {
    console.log(error);

    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }
});

module.exports = visitorAuth;
