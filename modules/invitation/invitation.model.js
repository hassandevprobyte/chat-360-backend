const mongoose = require("mongoose");

// Constants
const { MODELS, WORKSPACE_ROLES, STATUSES } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      required: [true, "workspace is required"],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      required: [true, "email is required"],
    },
    role: {
      type: String,
      enum: Object.values(WORKSPACE_ROLES),
      required: [true, "role is required"],
    },
    tokenHash: {
      type: String,
      required: [true, "token hash is required"],
      select: false,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "invited by is required"],
    },
    status: {
      type: String,
      enum: Object.values(STATUSES.INVITATION),
      default: STATUSES.INVITATION.PENDING,
    },
    expiresAt: {
      type: Date,
      required: [true, "expiration date is required"],
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

schema.index({ workspace: 1, email: 1, status: 1 });
schema.index({ tokenHash: 1 }, { unique: true });
schema.index({ expiresAt: 1 });

module.exports = mongoose.model(MODELS.INVITATION, schema);
