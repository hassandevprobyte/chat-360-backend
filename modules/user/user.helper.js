// Repositories
const membershipRepository = require("../membership/membership.repository");

// Commons
const formatters = require("../../common/formatters");
const { PERMISSIONS } = require("../../common/constants");

exports.getUserWorkspaces = async (userId) => {
  const memberships = await membershipRepository.getMembershipsByuserId(userId);

  return memberships.map(({ workspace, role }) => ({
    slug: workspace.slug,
    title: workspace.title,
    avatar: workspace.avatar || "",
    color: workspace.settings?.color || "",
    status: workspace.status,
    role,
    permissions: formatters.formatPermissions(PERMISSIONS[role]),
  }));
};

exports.transformUser = (user) => {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    role: user.role,
    status: user.status || null,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};
