const Joi = require("../../config/joi");

// Commons
const { FORM } = require("../../common/constants");

exports.getFormById = Joi.object({
  workspace: Joi.objectId().required(),
  id: Joi.objectId().required(),
});

exports.baseSchema = Joi.object({
  workspace: Joi.objectId(),
  website: Joi.objectId(),
  fields: Joi.array()
    .items(
      Joi.object({
        key: Joi.string()
          .valid(...Object.values(FORM.FIELDS))
          .required(),
        label: Joi.string().trim().lowercase().max(255).required(),
        required: Joi.boolean().default(false),
      }).unknown(false),
    )
    .min(1)
    .unique("key"),
  isActive: Joi.boolean(),
  isDeleted: Joi.boolean(),
  deletedAt: Joi.date(),
  createdBy: Joi.objectId(),
  metadata: Joi.object().unknown(true).default({}),
});

exports.createForm = exports.baseSchema
  .fork(["workspace", "website", "fields", "createdBy"], (schema) => schema.required())
  .fork(["isDeleted", "deletedAt"], (schema) => schema.strip());

exports.updateForm = exports.baseSchema
  .append({
    id: Joi.objectId().required(),
  })
  .fork(["createdBy", "isDeleted", "deletedAt"], (schema) => schema.strip());
