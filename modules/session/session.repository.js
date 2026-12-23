const Session = require("./session.model");

const POPULATION_PIPELINE = [{ path: "user" }];

exports.getAllSessions = async (filters) => {
  return Session.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getSessionsWithPagination = async (filters, offset, pageSize, sort) => {
  return Session.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getSessionsCount = async (filters) => {
  return Session.countDocuments(filters);
};

exports.getSessionById = async (sessionId) => {
  return Session.findById(sessionId).populate(POPULATION_PIPELINE).lean();
};

exports.getSessionByTokenHash = async (tokenHash) => {
  return Session.findOne({ tokenHash }).select("+tokenHash").populate(POPULATION_PIPELINE).lean();
};

exports.createSession = async (payload) => {
  return Session.create(payload);
};

exports.updateSessionById = async (sessionId, payload) => {
  return Session.findByIdAndUpdate(sessionId, payload, { returnDocument: "after" });
};

exports.deleteSessionById = async (sessionId) => {
  return Session.findByIdAndDelete(sessionId);
};
