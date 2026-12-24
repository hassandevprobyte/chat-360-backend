const Form = require("./form.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "website" }, { path: "createdBy" }];

const DEFAULT_FILTERS = { isDeleted: false };

exports.getAllForms = async (filters) => {
  return Form.find({ ...filters, ...DEFAULT_FILTERS })
    .sort({ createdAt: -1 })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getFormsWithPagination = async (filters, offset, pageSize, sort) => {
  return Form.find({ ...filters, ...DEFAULT_FILTERS })
    .skip(offset)
    .limit(pageSize)
    .sort(sort)
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getFormsCount = async (filters) => {
  return Form.countDocuments({ ...filters, ...DEFAULT_FILTERS });
};

exports.getFormById = async (formId) => {
  return Form.findOne({ _id: formId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.getFormByIdAndWorkspaceId = async (formId, workspaceId) => {
  return Form.findOne({ _id: formId, workspace: workspaceId, ...DEFAULT_FILTERS })
    .populate(POPULATION_PIPELINE)
    .lean();
};

exports.createForm = async (payload) => {
  return Form.create(payload);
};

exports.updateFormById = async (formId, payload) => {
  return Form.findOneAndUpdate({ _id: formId, ...DEFAULT_FILTERS }, payload, { returnDocument: "after" });
};

exports.deleteFormById = async (formId) => {
  return Form.findOneAndDelete({ _id: formId, ...DEFAULT_FILTERS });
};
