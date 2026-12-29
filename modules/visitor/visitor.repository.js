const Visitor = require("./visitor.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "website" }, { path: "widget" }];

exports.getAllVisitors = async (filters) => {
  return Visitor.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getVisitorsWithPagination = async (filters, offset, pageSize, sort) => {
  return Visitor.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getVisitorsCount = async (filters) => {
  return Visitor.countDocuments(filters);
};

exports.getVisitorById = async (visitorId) => {
  return Visitor.findById(visitorId).populate(POPULATION_PIPELINE).lean();
};

exports.getVisitorByIdAndWorkspaceId = async (visitorId, workspaceId) => {
  return Visitor.findOne({ _id: visitorId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

// Visitors created before resumeKey existed still come back with their long anonymousId
exports.getVisitorByResumeKey = async (workspaceId, key) => {
  return Visitor.findOne({ workspace: workspaceId, $or: [{ resumeKey: key }, { anonymousId: key, resumeKey: null }] }).lean();
};

exports.getResumeKey = async (visitorId) => {
  const visitor = await Visitor.findById(visitorId).select("anonymousId +resumeKey").lean();

  return visitor?.resumeKey || visitor?.anonymousId;
};

exports.getVisitorByContext = async (visitorId, workspaceId, websiteId, widgetId) => {
  return Visitor.findOne({ _id: visitorId, workspace: workspaceId, website: websiteId, widget: widgetId }).populate(POPULATION_PIPELINE).lean();
};

exports.createVisitor = async (payload) => {
  return Visitor.create(payload);
};

exports.upsertVisitor = async (filters, payload) => {
  return Visitor.findOneAndUpdate(filters, payload, { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true });
};

exports.updateVisitorById = async (visitorId, payload) => {
  return Visitor.findByIdAndUpdate(visitorId, payload, { returnDocument: "after" });
};

exports.deleteVisitorById = async (visitorId) => {
  return Visitor.findByIdAndDelete(visitorId);
};
