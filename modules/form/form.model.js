const mongoose = require("mongoose");

// Commons
const { FORM, MODELS } = require("../../common/constants");

const formFieldSchema = {
  _id: false,
  key: {
    type: String,
    enum: Object.values(FORM.FIELDS),
    required: [true, "Field key is required"],
  },
  label: {
    type: String,
    trim: true,
    required: [true, "Field label is required"],
  },
  required: {
    type: Boolean,
    default: false,
  },
};

const schema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      index: true,
      required: [true, "Workspace is required"],
    },
    website: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WEBSITE,
      index: true,
      required: [true, "Website is required"],
    },
    fields: {
      type: [formFieldSchema],
      default: [],
      validate: [
        {
          validator: (fields) => fields.length >= 1,
          message: "At least one form field is required",
        },
        {
          validator: (fields) => {
            const keys = fields.map((field) => field.key);
            return new Set(keys).size === keys.length;
          },
          message: "Duplicate form field keys are not allowed",
        },
      ],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "created by is required"],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

schema.index(
  { workspace: 1, website: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isDeleted: false,
    },
  },
);

module.exports = mongoose.model(MODELS.FORM, schema);
