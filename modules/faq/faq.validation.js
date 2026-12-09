const Boom = require("@hapi/boom");

// Respositories
const faqRepository = require("./faq.repository");

// Constants
const { FAQ, MESSAGE } = require("../../common/constants");

exports.MAX_SHORTCUTS_PER_USER = 300;

exports.throwErrorIfFAQDoesNotExistInContextOfWorkspace = async (faqId, workspaceId) => {
  const faq = await faqRepository.getFaqByIdAndWorkspaceId(faqId, workspaceId);

  if (!faq) {
    throw Boom.notFound(MESSAGE.error.faq.notFound);
  }

  return faq;
};

exports.throwErrorIfAnyFAQDoesNotExistInContextOfWorkspace = async (faqIds, workspaceId) => {
  const faq = await faqRepository.getFaqsByIdsAndWorkspaceId(faqIds, workspaceId);

  if (!faq) {
    throw Boom.notFound(MESSAGE.error.faq.notFound);
  }

  return faq;
};

exports.throwErrorIfFAQQuestionExistsInContextOfWorkspace = async (question, workspaceId) => {
  const faq = await faqRepository.getFaqByQuestionAndWorkspaceId(question, workspaceId);

  if (faq) {
    throw Boom.notFound(MESSAGE.error.faq.alreadyExists);
  }
};

exports.throwErrorIfMaximumNumberOfFAQsReachedInContextOfWorkspace = async (workspaceId) => {
  const faq = await faqRepository.getFaqCount({ workspace: workspaceId });

  if (faq >= FAQ.MAX_PER_WORKSPACE) {
    throw Boom.badRequest(MESSAGE.error.faq.maxPerUser);
  }
};
