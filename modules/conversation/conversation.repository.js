const Conversation = require("./conversation.model");

const POPULATION_PIPELINE = [
  { path: "workspace" },
  { path: "website" },
  { path: "widget" },
  { path: "visitor" },
  { path: "assignedTo" },
  { path: "tags" },
  { path: "lastMessage" },
  { path: "firstAgentReplyBy" },
  { path: "closedBy" },
];

const DEFAULT_FILTERS = { isDeleted: false };

exports.getAllConversations = async (filters) => {
  return Conversation.find({ ...filters, ...DEFAULT_FILTERS })
    .sort({ createdAt: -1 })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getConversationsWithPagination = async (filters, offset, pageSize, sort) => {
  return Conversation.find({ ...filters, ...DEFAULT_FILTERS })
    .skip(offset)
    .limit(pageSize)
    .sort(sort)
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getConversationsCount = async (filters) => {
  return Conversation.countDocuments({ ...filters, ...DEFAULT_FILTERS });
};

exports.getConversationById = async (conversationId) => {
  return Conversation.findOne({ _id: conversationId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getConversationByIdAndWorkspaceId = async (conversationId, workspaceId) => {
  return Conversation.findOne({ _id: conversationId, workspace: workspaceId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getConversationByVisitorIdAndWorkspaceId = async (visitorId, workspaceId) => {
  return Conversation.findOne({ visitor: visitorId, workspace: workspaceId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getConversationByContext = async (conversationId, workspaceId, websiteId, widgetId, visitorId) => {
  return Conversation.findOne({ _id: conversationId, workspace: workspaceId, website: websiteId, widget: widgetId, visitor: visitorId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.createConversation = async (payload) => {
  return Conversation.create(payload);
};

exports.updateConversationById = async (conversationId, payload) => {
  return Conversation.findOneAndUpdate({ _id: conversationId, ...DEFAULT_FILTERS }, payload, { returnDocument: "after" }).populate(POPULATION_PIPELINE);
};

exports.deleteConversationById = async (conversationId) => {
  return Conversation.findOneAndDelete({ _id: conversationId, ...DEFAULT_FILTERS });
};
