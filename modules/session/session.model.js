const mongoose = require("mongoose");

// Commons
const { MODELS, TYPES } = require("../../common/constants");

const deviceSchema = {
  browser: {
    name: {
      type: String,
      default: null,
    },
    version: {
      type: String,
      default: null,
    },
  },
  os: {
    name: {
      type: String,
      default: null,
    },
    version: {
      type: String,
      default: null,
    },
  },
  type: {
    type: String,
    default: null,
  },
  vendor: {
    type: String,
    default: null,
  },
  model: {
    type: String,
    default: null,
  },
};

const schema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "user is required"],
    },
    tokenHash: {
      type: String,
      select: false,
      required: [true, "token hash is required"],
    },
    type: {
      type: String,
      enum: Object.values(TYPES.SESSION),
      required: [true, "type is required"],
    },
    expiresAt: {
      type: Date,
      required: [true, "expires at is required"],
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    userAgent: {
      type: String,
      default: null,
    },
    clientLabel: {
      type: String,
      trim: true,
      default: null,
    },
    device: {
      type: deviceSchema,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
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

schema.index({ tokenHash: 1 }, { unique: true });
schema.index({ user: 1, revokedAt: 1, expiresAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model(MODELS.SESSION, schema);
