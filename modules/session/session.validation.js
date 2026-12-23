const Boom = require("@hapi/boom");

// Repositories
const sessionRepository = require("./session.repository");

// Constants
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfSessionDoesNotExist = async (sessionId) => {
  const session = await sessionRepository.getSessionById(sessionId);

  if (!session) {
    throw Boom.notFound(MESSAGE.error.session.notFound);
  }

  return session;
};

