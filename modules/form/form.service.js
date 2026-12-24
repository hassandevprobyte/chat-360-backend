const lodash = require("lodash");

// Repositories
const formRepository = require("./form.repository");

// Validators
const joi = require("../../config/joi");
const joiSchema = require("./form.schema");
const formValidation = require("./form.validation");
const userValidation = require("../user/user.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const websiteValidation = require("../website/website.validation");
const membershipValidation = require("../membership/membership.validation");

exports.getAllForms = async (filters) => {
  return formRepository.getAllForms(filters);
};

exports.getFormsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [forms, totalCount] = await Promise.all([formRepository.getFormsWithPagination(filters, offset, pageSize, sort), formRepository.getFormsCount(filters)]);

  const meta = {
    totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    page,
    pageSize,
  };

  return { data: forms, meta };
};

exports.getFormById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getFormById);

  return formValidation.throwErrorIfFormDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createForm = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.createForm);

  await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    userValidation.throwErrorIfUserDoesNotExist(validatedPayload.createdBy),
    membershipValidation.throwErrorIfMembershipUserDoesNotExistInContextOfWorkspace(validatedPayload.createdBy, validatedPayload.workspace),
  ]);

  return formRepository.createForm(validatedPayload);
};

exports.updateForm = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateForm);

  const existingForm = await formValidation.throwErrorIfFormDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  const updatePayload = {};

  if (validatedPayload.isActive !== undefined && validatedPayload.isActive !== existingForm?.isActive) {
    updatePayload.isActive = validatedPayload.isActive;
  }

  if (validatedPayload.fields && !lodash.isEqual(validatedPayload.fields, existingForm?.fields)) {
    updatePayload.fields = validatedPayload.fields;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingForm?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingForm;

  return formRepository.updateFormById(validatedPayload.id, updatePayload);
};

exports.deleteForm = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getFormById);

  await formValidation.throwErrorIfFormDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await formRepository.updateFormById(validatedPayload.id, { isDeleted: true, deletedAt: new Date() });

  return { deletedId: validatedPayload.id };
};
