const Invitation = require("./invitation.model");

const POPULATION_PIPELINE = [{ path: "workspace" }, { path: "invitedBy" }];

exports.getAllInvitations = async (filters) => {
  return Invitation.find(filters).sort({ createdAt: -1 }).populate(POPULATION_PIPELINE).lean();
};

exports.getInvitationsWithPagination = async (filters, offset, pageSize, sort) => {
  return Invitation.find(filters).skip(offset).limit(pageSize).sort(sort).populate(POPULATION_PIPELINE).lean();
};

exports.getInvitationsCount = async (filters) => {
  return Invitation.countDocuments(filters);
};

exports.getInvitationById = async (invitationId) => {
  return Invitation.findById(invitationId).populate(POPULATION_PIPELINE).lean();
};

exports.getInvitationByIdAndWorkspaceId = async (invitationId, workspaceId) => {
  return Invitation.findOne({ _id: invitationId, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getInvitationsByEmailAndWorkspaceId = async (email, workspaceId) => {
  return Invitation.find({ email, workspace: workspaceId }).populate(POPULATION_PIPELINE).lean();
};

exports.getInvitationByTokenHash = async (tokenHash) => {
  return Invitation.findOne({ tokenHash }).select("+tokenHash").populate(POPULATION_PIPELINE).lean();
};

exports.createInvitation = async (payload) => {
  return Invitation.create(payload);
};

exports.updateInvitationById = async (invitationId, payload) => {
  return Invitation.findByIdAndUpdate(invitationId, payload, { returnDocument: "after" });
};

exports.deleteInvitationById = async (invitationId) => {
  return Invitation.findByIdAndDelete(invitationId);
};
