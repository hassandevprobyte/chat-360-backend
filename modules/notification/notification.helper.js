// Repositories
const membershipRepository = require("../../modules/membership/membership.repository");
const userRepository = require("../../modules/user/user.repository");

exports.resolveRecipients = async ({ workspace, users }) => {
  let userIds = [];

  if (workspace) {
    const query = { workspace };

    if (users?.length) {
      query.user = { $in: users };
    }

    const memberships = await membershipRepository.getAllMemberships(query);

    userIds = memberships.map((membership) => String(membership.user?._id));
  } else if (users?.length) {
    userIds = users.map(String);
  }

  userIds = [...new Set(userIds.filter(Boolean))];

  if (!userIds.length) {
    return [];
  }

  const existingUsers = await userRepository.getUsersByIds(userIds);

  return existingUsers.map((user) => user._id);
};
