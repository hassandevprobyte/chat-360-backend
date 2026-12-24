const Endpoint = require("./endpoint.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "website" }, { path: "createdBy" }];

exports.getAllEndpoints = async (filters) => {
  return Endpoint.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getEndpointsWithPagination = async (filters, offset, pageSize, sort) => {
  return Endpoint.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getEndpointsCount = async (filters) => {
  return Endpoint.countDocuments(filters);
};

exports.getEndpointById = async (endpointId) => {
  return Endpoint.findById(endpointId).populate(POPULATION_PIPELINE).lean();
};

exports.createEndpoint = async (payload) => {
  return Endpoint.create(payload);
};

exports.updateEndpointById = async (endpointId, payload) => {
  return Endpoint.findByIdAndUpdate(endpointId, payload, { returnDocument: "after" });
};

exports.deleteEndpointById = async (endpointId) => {
  return Endpoint.findByIdAndDelete(endpointId);
};
