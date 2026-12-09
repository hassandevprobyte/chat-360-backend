const mongoose = require("mongoose");

// Constants
const { MODELS } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      required: [true, "workspace is required"],
    },
    question: {
      type: String,
      trim: true,
      lowercase: true,
      required: [true, "title is required"],
    },
    answer: {
      type: String,
      trim: true,
      lowercase: true,
      required: [true, "title is required"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "created by is required"],
    },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ workspace: 1, question: 1, isActive: 1 });

module.exports = mongoose.model(MODELS.FAQ, schema);
