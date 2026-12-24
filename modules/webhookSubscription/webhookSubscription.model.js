const mongoose = require("mongoose");

// Commons
const { MODELS, WEBHOOK_EVENTS } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      required: [true, "workspace is required"],
    },
    website: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WEBSITE,
      required: [true, "website is required"],
    },
    title: {
      type: String,
      trim: true,
      required: [true, "title is required"],
    },
    url: {
      type: String,
      trim: true,
      required: [true, "url is required"],
    },
    events: {
      type: [
        {
          type: String,
          enums: Object.values(WEBHOOK_EVENTS),
          required: [true, "event is required"],
        },
      ],
      default: undefined,
      required: [true, "events are required"],
      validate: [
        {
          validator: (events) => Array.isArray(events) && events.length > 0,
          message: "At least one event is required",
        },
        {
          validator: (events) => Array.isArray(events) && new Set(events).size === events.length,
          message: "Duplicate events are not allowed",
        },
      ],
    },
    secret: {
      type: String,
      select: false,
      required: [true, "secret key is required"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  },
);

schema.index({ secret: 1 }, { unique: true });
schema.index({ workspace: 1, website: 1, isActive: 1, events: 1 });

module.exports = mongoose.model(MODELS.WEBHOOK_SUBSCRIPTION, schema);
