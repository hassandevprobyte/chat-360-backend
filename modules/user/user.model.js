const mongoose = require("mongoose");

// Constants
const { MODELS, STATUSES, PLATFORM_ROLES } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      lowercase: true,
      required: [true, "name is required"],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      required: [true, "email is required"],
    },
    avatar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.ATTACHMENT,
    },
    password: {
      type: String,
      select: false,
      required: [true, "password is required"],
    },
    role: {
      type: String,
      enum: Object.values(PLATFORM_ROLES),
      required: [true, "Platform role is required"],
    },
    status: {
      type: String,
      enum: Object.values(STATUSES.USER),
      default: STATUSES.USER.ACTIVE,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
    },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ email: 1 }, { unique: 1 });

module.exports = mongoose.model(MODELS.USER, schema);
