const mongoose = require("mongoose");

// Commons
const { MODELS, WEBHOOK_EVENTS } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      trim: true,
      unique: true,
      required: [true, "event id is required"],
    },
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
    event: {
      type: String,
      enum: Object.values(WEBHOOK_EVENTS),
      required: [true, "event is required"],
    },
    resource: {
      type: String,
      required: [true, "resource is required"],
      trim: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "resource id is required"],
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, "payload is required"],
    },
    occurredAt: {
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
  },
);

schema.index({ eventId: 1 }, { unique: true });

module.exports = mongoose.model(MODELS.WEBHOOK_EVENT, schema);
