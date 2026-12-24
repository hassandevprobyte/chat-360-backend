const bcrypt = require("bcrypt");
const Boom = require("@hapi/boom");

// Repositories
const userRepository = require("../user/user.repository");
const workspaceRepository = require("../workspace/workspace.repository");

// Constants
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfUserEmailDoesNotExist = async (userEmail) => {
  const user = await userRepository.getUserByEmail(userEmail);

  if (!user) {
    throw Boom.notFound(MESSAGE.error.auth.emailNotExists);
  }

  return user;
};

exports.throwErrorIfUserIsInactive = (user) => {
  if (!user.isActive) {
    throw Boom.forbidden(MESSAGE.error.auth.accessDenied);
  }
};

exports.throwErrorIfPasswordIncorrect = async (password, userId) => {
  const user = await userRepository.getUserPasswordById(userId);

  const match = await bcrypt.compare(password, user?.password);

  if (!match) {
    throw Boom.badRequest(MESSAGE.error.auth.invalidCredentials);
  }

  return user;
};

exports.throwErrorIfUserEmailIsVerified = async (userId) => {
  const user = await userRepository.getUserById(userId);

  if (user.isEmailVerified) {
    throw Boom.badRequest(MESSAGE.error.auth.emailVerified);
  }
};

exports.throwErrorIfUserWorkspaceDoesNotExist = async (userId) => {
  const workspace = await workspaceRepository.getWorkspaceByUserId(userId);

  if (!workspace) {
    throw Boom.notFound(MESSAGE.error.workspace.notFound);
  }

  return workspace;
};

exports.throwErrorIfRefreshTokenDoesNotExist = (refreshToken) => {
  if (!refreshToken) {
    throw Boom.badRequest(MESSAGE.error.auth.forbidden);
  }

  return refreshToken;
};
