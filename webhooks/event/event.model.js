const mongoose = require("mongoose");

// Commons
const { MODELS } = require("../../../common/constants");

// Constants
const { WEBHOOK_SCOPES, WEBHOOK_EVENTS } = require("../../common/constants");

const schema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: [true, "event id is required"],
      unique: true,
      immutable: true,
      trim: true,
    },

    scope: {
      type: String,
      enum: Object.values(WEBHOOK_SCOPES),
      required: [true, "scope is required"],
      immutable: true,
    },

    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WORKSPACE,
      required: [true, "workspace is required"],
      immutable: true,
    },

    website: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WEBSITE,
      default: null,
      immutable: true,
    },

    widget: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WIDGET,
      default: null,
      immutable: true,
    },

    event: {
      type: String,
      required: [true, "event is required"],
      immutable: true,
      validate: {
        validator: function (event) {
          const availableEvents = {
            [WEBHOOK_SCOPES.WORKSPACE]: Object.values(WEBHOOK_EVENTS.WORKSPACE),

            [WEBHOOK_SCOPES.WEBSITE]: Object.values(WEBHOOK_EVENTS.WEBSITE),

            [WEBHOOK_SCOPES.WIDGET]: Object.values(WEBHOOK_EVENTS.WIDGET),
          };

          return availableEvents[this.scope]?.includes(event) || false;
        },
        message: "Invalid event for the selected webhook scope",
      },
    },

    resource: {
      type: String,
      required: [true, "resource is required"],
      trim: true,
      immutable: true,
    },

    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "resource id is required"],
      immutable: true,
    },

    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, "payload is required"],
      immutable: true,
    },

    occurredAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      immutable: true,
    },
  },
  {
    timestamps: true,
  },
);

// Validate event scope
schema.pre("validate", function () {
  switch (this.scope) {
    case WEBHOOK_SCOPES.WORKSPACE:
      this.website = null;
      this.widget = null;
      break;

    case WEBHOOK_SCOPES.WEBSITE:
      if (!this.website) {
        this.invalidate("website", "website is required for website-level events");
      }
      break;

    case WEBHOOK_SCOPES.WIDGET:
      if (!this.website) {
        this.invalidate("website", "website is required for widget-level events");
      }

      if (!this.widget) {
        this.invalidate("widget", "widget is required for widget-level events");
      }
      break;
  }
});

// Indexes
schema.index({
  workspace: 1,
  createdAt: -1,
});

schema.index({
  website: 1,
  createdAt: -1,
});

schema.index({
  widget: 1,
  createdAt: -1,
});

schema.index({
  event: 1,
  occurredAt: -1,
});

module.exports = mongoose.model(MODELS.WEBHOOK_EVENT, schema);
