const mongoose = require("mongoose");

// Commons
const { MODELS, STATUSES, WORKSPACE_ROLES } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      required: [true, "workspace is required"],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "user is required"],
    },
    role: {
      type: String,
      enum: Object.values(WORKSPACE_ROLES),
      required: [true, "role is required"],
    },
    status: {
      type: String,
      enum: Object.values(STATUSES.MEMBERSHIP),
      default: STATUSES.MEMBERSHIP.PENDING,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    joinedAt: {
      type: Date,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
    },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ workspace: 1, user: 1 }, { unique: true });
schema.index({ workspace: 1, role: 1, isActive: 1 });
schema.index({ user: 1, isActive: 1 });

module.exports = mongoose.model(MODELS.MEMBERSHIP, schema);
