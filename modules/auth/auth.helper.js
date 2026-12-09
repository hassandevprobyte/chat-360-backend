// Repositories
const membershipRepository = require("../membership/membership.repository");

// Commons
const formatters = require("../../common/formatters");

// Constants
const { PERMISSIONS } = require("../../common/constants");

exports.getUserWorkspaces = async (userId) => {
  const memberships = await membershipRepository.getAllActiveMembershipsByuserId(userId);

  return memberships.map(({ workspace, role }) => ({
    slug: workspace.slug,
    title: workspace.title,
    avatar: workspace.avatar || "",
    color: workspace.settings?.color || "",
    status: workspace.status,
    role,
    permissions: formatters.formatPermissions(PERMISSIONS[role.toUpperCase()]),
  }));
};
