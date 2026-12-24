const mongoose = require("mongoose");

// Constants
const { COLORS, CURRENCY, LOCALES, MODELS, STATUSES, TIMEZONE, WORKSPACE } = require("../../common/constants");

const settingSchema = {
  _id: false,
  color: {
    type: String,
    enum: Object.values(COLORS),
    default: COLORS.GRAY,
  },
  timezone: {
    type: String,
    enum: Object.values(TIMEZONE),
    default: TIMEZONE.UTC,
  },
  currency: {
    type: String,
    enum: Object.values(CURRENCY),
    default: CURRENCY.USD,
  },
  locale: {
    type: String,
    enum: Object.values(LOCALES),
    default: LOCALES.EN_US,
  },
  allowedIPs: [
    {
      type: String,
      trim: true,
    },
  ],
};

const schema = new mongoose.Schema(
  {
    slug: {
      type: String,
      trim: true,
      required: [true, "slug is required"],
    },
    title: {
      type: String,
      trim: true,
      lowercase: true,
      required: [true, "title is required"],
    },
    avatar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.ATTACHMENT,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    website: {
      type: String,
      trim: true,
      lowercase: true,
    },
    industry: {
      type: String,
      enum: Object.values(WORKSPACE.INDUSTRY),
    },
    companySize: {
      type: String,
      enum: Object.values(WORKSPACE.COMPANY_SIZE),
    },
    description: {
      type: String,
      trim: true,
      lowercase: true,
    },
    status: {
      type: String,
      enum: Object.values(STATUSES.WORKSPACE),
      default: STATUSES.WORKSPACE.ACTIVE,
    },
    settings: {
      type: settingSchema,
      default: () => ({}),
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      required: [true, "created by is required"],
    },
  },
  { timestamps: true },
);

schema.index({ slug: 1 }, { unique: true });

module.exports = mongoose.model(MODELS.WORKSPACE, schema);
