// Repositories
const faqRepository = require("./faq.repository");

// Validators
const joi = require("../../config/joi");
const joiSchema = require("./faq.schema");
const faqValidation = require("./faq.validation");
const userValidation = require("../user/user.validation");
const workspaceValidation = require("../workspace/workspace.validation");

exports.getAllFaqs = async (filters) => {
  return faqRepository.getAllFaqs(filters);
};

exports.getFaqsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [faqs, totalCount] = await Promise.all([faqRepository.getFaqsWithPagination(filters, offset, pageSize, sort), faqRepository.getFaqCount(filters)]);

  const meta = {
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    page,
    pageSize,
  };

  return { data: faqs, meta };
};

exports.getFaqById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getFaqById);

  return faqValidation.throwErrorIfFAQDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createFaq = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createFaq);

  await Promise.all([
    userValidation.throwErrorIfUserDoesNotExist(validatedPayload.createdBy),
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    faqValidation.throwErrorIfMaximumNumberOfFAQsReachedInContextOfWorkspace(validatedPayload.workspace),
    faqValidation.throwErrorIfFAQQuestionExistsInContextOfWorkspace(validatedPayload.question, validatedPayload.workspace),
  ]);

  return faqRepository.createFaq(validatedPayload);
};

exports.updateFaq = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateFaq);

  const existingFaq = await faqValidation.throwErrorIfFAQDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  const updatePayload = {};

  if (validatedPayload.question && validatedPayload.question !== existingFaq?.question) {
    await faqValidation.throwErrorIfFAQQuestionExistsInContextOfWorkspace(validatedPayload.question, validatedPayload.workspace);
    updatePayload.question = validatedPayload.question;
  }

  if (validatedPayload.answer && validatedPayload.answer !== existingFaq?.answer) {
    updatePayload.answer = validatedPayload.answer;
  }

  if (validatedPayload.isActive !== undefined && validatedPayload.isActive !== existingFaq?.isActive) {
    updatePayload.isActive = validatedPayload.isActive;
  }

  if (!Object.keys(updatePayload).length) return existingFaq;

  return faqRepository.updateFaqById(validatedPayload.id, updatePayload);
};

exports.deleteFaq = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getFaqById);

  await faqValidation.throwErrorIfFAQDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await faqRepository.deleteFaqById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
