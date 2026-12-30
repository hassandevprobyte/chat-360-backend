const Message = require("./message.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "conversation" }, { path: "sender" }, { path: "visitor" }, { path: "attachments" }];

const DEFAULT_FILTERS = { isDeleted: false };

exports.getAllMessages = async (filters) => {
  return Message.find({ ...filters, ...DEFAULT_FILTERS })
    .sort({ createdAt: -1 })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getMessagesWithPagination = async (filters, offset, pageSize, sort) => {
  return Message.find({ ...filters, ...DEFAULT_FILTERS })
    .skip(offset)
    .limit(pageSize)
    .sort(sort)
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getMessagesCount = async (filters) => {
  return Message.countDocuments({ ...filters, ...DEFAULT_FILTERS });
};

exports.getMessageById = async (messageId) => {
  return Message.findOne({ _id: messageId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getMessageByIdAndWorkspaceId = async (messageId, workspaceId) => {
  return Message.findOne({ _id: messageId, workspace: workspaceId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getMessageByContext = async (messageId, workspaceId, conversationId) => {
  return Message.findOne({ _id: messageId, workspace: workspaceId, conversation: conversationId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.createMessage = async (payload) => {
  return Message.create(payload);
};

exports.updateMessageById = async (messageId, payload) => {
  return Message.findOneAndUpdate({ _id: messageId, ...DEFAULT_FILTERS }, payload, {
    returnDocument: "after",
    runValidators: true,
  }).populate(POPULATION_PIPELINE);
};

exports.bulkUpdateMessages = async (filters, payload) => {
  return Message.updateMany({ ...filters, ...DEFAULT_FILTERS }, payload);
};

exports.deleteMessageById = async (messageId) => {
  return Message.findOneAndDelete({ _id: messageId, ...DEFAULT_FILTERS });
};
