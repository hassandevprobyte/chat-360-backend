const mongoose = require("mongoose");

// Commons
const { MODELS, TYPES } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "user is required"],
    },
    type: {
      type: String,
      enum: Object.values(TYPES.NOTIFICATION),
      required: [true, "type is required"],
    },
    title: {
      type: String,
      trim: true,
      required: [true, "title is required"],
    },
    message: {
      type: String,
      trim: true,
      default: "",
    },
    readAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

schema.index({ user: 1, readAt: 1, createdAt: -1 });
schema.index({ user: 1, workspace: 1, createdAt: -1 });
schema.index({ workspace: 1, createdAt: -1 });

module.exports = mongoose.model(MODELS.NOTIFICATION, schema);
