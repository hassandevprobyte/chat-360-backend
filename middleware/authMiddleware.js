const asyncHandler = require("express-async-handler");
const Boom = require("@hapi/boom");
const jwt = require("jsonwebtoken");
const { AsyncLocalStorage } = require("async_hooks");

// Repositories
const userValidation = require("../modules/user/user.validation");

// Constants
const { MESSAGE, TYPES } = require("../common/constants");

// Environment variables
const { env } = require("../config");

// Helpers
const authHelpers = require("../common/helpers/authHelper");

const protect = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.accessToken;

  if (!token) {
    throw Boom.unauthorized(`${MESSAGE.error.auth.unauthorized}, no token provided`);
  }

  try {
    const decoded = authHelpers.verifyToken({ token, secret: env.JWT.ACCESS_TOKEN_SECRET, audience: TYPES.JWT_AUDIENCE.DASHBOARD, type: TYPES.JWT_TOKEN.ACCESS });

    req.context = {
      user: await userValidation.throwErrorIfUserDoesNotExist(decoded.id),
    };

    if (!req.context.user.isActive) {
      throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
    }

    return next();
  } catch (error) {
    console.log(error);

    return next(Boom.unauthorized(MESSAGE.error.auth.unauthorized));
  }
});

module.exports = protect;
