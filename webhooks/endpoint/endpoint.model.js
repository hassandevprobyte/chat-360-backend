const mongoose = require("mongoose");

// Commons
const { MODELS, WEBHOOK_SCOPES, WEBHOOK_EVENTS } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    scope: {
      type: String,
      enum: Object.values(WEBHOOK_SCOPES),
      required: [true, "scope is required"],
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      required: [true, "workspace is required"],
    },
    website: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WEBSITE,
      default: null,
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
        {
          validator: function (events) {
            const availableEvents = {
              [WEBHOOK_SCOPES.WORKSPACE]: Object.values(WEBHOOK_EVENTS.WORKSPACE),
              [WEBHOOK_SCOPES.WEBSITE]: Object.values(WEBHOOK_EVENTS.WEBSITE),
            };

            return Array.isArray(events) && events.every((event) => availableEvents[this.scope]?.includes(event));
          },
          message: "Invalid event for the selected webhook scope",
        },
      ],
    },
    secretKey: {
      type: String,
      select: false,
      required: [true, "secret key is required"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastDeliveredAt: {
      type: Date,
      default: null,
    },
    lastFailureAt: {
      type: Date,
      default: null,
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
      default: {},
    },
  },
  {
    timestamps: true,
  },
);

// Validate endpoint scope
schema.pre("validate", function () {
  switch (this.scope) {
    case WEBHOOK_SCOPES.WORKSPACE:
      this.website = null;
      this.widget = null;
      break;

    case WEBHOOK_SCOPES.WEBSITE:
      this.widget = null;

      if (!this.website) {
        this.invalidate("website", "website is required for website-level webhooks");
      }
      break;
  }
});

// Indexes
schema.index({
  workspace: 1,
  scope: 1,
  isActive: 1,
  deletedAt: 1,
});

schema.index({
  website: 1,
  scope: 1,
  isActive: 1,
  deletedAt: 1,
});

schema.index({
  widget: 1,
  isActive: 1,
  deletedAt: 1,
});

schema.index({
  workspace: 1,
  createdAt: -1,
});

module.exports = mongoose.model(MODELS.WEBHOOK_ENDPOINT, schema);
