const Membership = require("./membership.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "user" }, { path: "invitedBy" }];

exports.getAllMemberships = async (filters) => {
  return Membership.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getMembershipsWithPagination = async (filters, offset, pageSize, sort) => {
  return Membership.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getMembershipsCount = async (filters) => {
  return Membership.countDocuments(filters);
};

exports.getMembershipById = async (membershipId) => {
  return Membership.findById(membershipId).populate(POPULATION_PIPELINE).lean();
};

exports.getMembershipByIdAndWorkspaceId = async (membershipId, workspaceId) => {
  return Membership.findOne({ _id: membershipId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getMembershipByuserIdAndWorkspaceId = async (userId, workspaceId) => {
  return Membership.findOne({ user: userId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getAllActiveMembershipsByuserId = async (userId) => {
  return Membership.find({ user: userId, isActive: true }).populate(POPULATION_PIPELINE).lean();
};

exports.createMembership = async (payload) => {
  return Membership.create(payload);
};

exports.updateMembershipById = async (membershipId, payload) => {
  return Membership.findByIdAndUpdate(membershipId, payload, { returnDocument: "after" });
};

exports.deleteMembershipById = async (membershipId) => {
  return Membership.findByIdAndDelete(membershipId);
};
