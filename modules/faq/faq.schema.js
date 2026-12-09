const Joi = require("../../config/joi");

exports.getFaqById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  question: Joi.string().lowercase().trim().min(2).max(255),
  answer: Joi.string().lowercase().trim().min(2).max(255),
  isActive: Joi.boolean(),
  createdBy: Joi.objectId(),
});

exports.createFaq = exports.baseSchema.fork(["workspace", "question", "answer", "createdBy"], (schema) => schema.required()).fork("isActive", (schema) => schema.default(true));

exports.updateFaq = exports.baseSchema.append({ id: Joi.objectId().required() });
