const mongoose = require("mongoose");

// Constants
const { CONVERSATION_PRIORITY, MODELS, STATUSES } = require("../../common/constants");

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
    widget: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.WIDGET,
      required: [true, "widget is required"],
    },
    visitor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.VISITOR,
      required: [true, "visitor is required"],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(STATUSES.CONVERSATION),
      default: STATUSES.CONVERSATION.OPEN,
    },
    priority: {
      type: String,
      enum: Object.values(CONVERSATION_PRIORITY),
      default: CONVERSATION_PRIORITY.NORMAL,
    },
    subject: {
      type: String,
      default: null,
      maxlength: 255,
    },
    tags: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: MODELS.TAG }],
      default: [],
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.MESSAGE,
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: null,
    },
    firstResponseAt: {
      type: Date,
      default: null,
    },
    firstAgentReplyBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      default: null,
    },
    reopenedAt: {
      type: Date,
      default: null,
    },
    messageCount: {
      type: Number,
      default: 0,
    },
    visitorUnreadCount: {
      type: Number,
      default: 0,
    },
    agentUnreadCount: {
      type: Number,
      default: 0,
    },
    visitorLastReadAt: {
      type: Date,
      default: null,
    },
    agentLastReadAt: {
      type: Date,
      default: null,
    },
    startedPage: {
      type: String,
      default: null,
      maxlength: 512,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.USER,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ workspace: 1, status: 1, lastMessageAt: -1 });
schema.index({ workspace: 1, assignedTo: 1, status: 1, lastMessageAt: -1 });
schema.index({ workspace: 1, visitor: 1, createdAt: -1 });
schema.index({ workspace: 1, website: 1, createdAt: -1 });
schema.index({ workspace: 1, widget: 1, createdAt: -1 });
schema.index({ workspace: 1, tags: 1 });

module.exports = mongoose.model(MODELS.CONVERSATION, schema);
