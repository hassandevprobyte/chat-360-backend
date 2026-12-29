const Boom = require("@hapi/boom");
const asyncHandler = require("express-async-handler");

// Validations
const visitorValidation = require("../modules/visitor/visitor.validation");

// Helpers
const widgetHelpers = require("../modules/widget/widget.helper");

// Environment Variables
const env = require("../config/env");

// Commons
const authHelpers = require("../common/helpers/authHelper");
const { MESSAGE, TYPES } = require("../common/constants");

const visitorAuth = asyncHandler(async (req, res, next) => {
  const token = req.header("x-visitor-token");

  if (!token) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  const decoded = authHelpers.verifyToken({ token, secret: env.JWT.WIDGET_TOKEN_SECRET, audience: TYPES.JWT_AUDIENCE.WIDGET, type: TYPES.JWT_TOKEN.VISITOR });

  const { workspace, website, widget } = await widgetHelpers.resolveByIds(decoded);

  // The visitor token was issued on an allowed website, so the chat window may use it too
  if (!widgetHelpers.isWidgetHost(widgetHelpers.requestOriginHost(req))) {
    await widgetHelpers.assertOriginAllowed(website, req);
  }

  const visitor = await visitorValidation.throwErrorIfVisitorDoesNotExistInContext(decoded.visitorId, workspace._id, website._id, widget._id);

  if (visitor.anonymousId !== decoded.anonymousId) {
    throw Boom.forbidden(MESSAGE.error.auth.forbidden);
  }

  req.context = {
    workspace,
    website,
    widget,
    visitor,
  };

  return next();
});

module.exports = visitorAuth;
