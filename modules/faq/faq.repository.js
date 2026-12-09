const Faq = require("./faq.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "createdBy" }];

exports.getAllFaqs = async (filters) => {
  return Faq.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getFaqsWithPagination = async (filters, offset, pageSize, sort) => {
  return Faq.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getFaqCount = async (filters) => {
  return Faq.countDocuments(filters);
};

exports.getFaqById = async (faqId) => {
  return Faq.findById(faqId).populate(POPULATION_PIPELINE).lean();
};

exports.getFaqByIdAndWorkspaceId = async (faqId, workspaceId) => {
  return Faq.findOne({ _id: faqId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getFaqsByIdsAndWorkspaceId = async (faqIds, workspaceId) => {
  return Faq.find({ _id: { $in: faqIds }, workspace: workspaceId })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getFaqByWorkspaceId = async (workspaceId) => {
  return Faq.findOne({ workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getFaqByUserId = async (userId) => {
  return Faq.findOne({ user: userId }).populate(POPULATION_PIPELINE).lean();
};

exports.getFaqByQuestionAndWorkspaceId = async (question, workspaceId) => {
  return Faq.findOne({ question, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.createFaq = async (payload) => {
  return Faq.create(payload);
};

exports.updateFaqById = async (faqId, payload) => {
  return Faq.findByIdAndUpdate(faqId, payload, { returnDocument: "after" });
};

exports.deleteFaqById = async (faqId) => {
  return Faq.findByIdAndDelete(faqId);
};
