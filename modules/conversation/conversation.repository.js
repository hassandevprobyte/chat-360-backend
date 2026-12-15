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

exports.getAllConversations = async (filters) => {
  return Conversation.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getConversationsWithPagination = async (filters, offset, pageSize, sort) => {
  return Conversation.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getConversationsCount = async (filters) => {
  return Conversation.countDocuments(filters);
};

exports.getConversationById = async (conversationId) => {
  return Conversation.findById(conversationId).populate(POPULATION_PIPELINE).lean();
};

exports.getConversationByIdAndWorkspaceId = async (conversationId, workspaceId) => {
  return Conversation.findOne({ _id: conversationId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getConversationByVisitorIdAndWorkspaceId = async (visitorId, workspaceId) => {
  return Conversation.findOne({ visitor: visitorId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getConversationByContext = async (conversationId, workspaceId, websiteId, widgetId, visitorId) => {
  return Conversation.findOne({ _id: conversationId, workspace: workspaceId, website: websiteId, widget: widgetId, visitor: visitorId }).populate(POPULATION_PIPELINE).lean();
};

exports.createConversation = async (payload) => {
  return Conversation.create(payload);
};

exports.updateConversationById = async (conversationId, payload) => {
  return Conversation.findByIdAndUpdate(conversationId, payload, { returnDocument: "after" });
};

exports.deleteConversationById = async (conversationId) => {
  return Conversation.findByIdAndDelete(conversationId);
};
