// Utilities
const objectId = require("../../common/utils/objectId");

// Repositories
const membershipRepository = require("../../modules/membership/membership.repository");
const userRepository = require("../../modules/user/user.repository");

exports.resolveRecipients = async ({ workspace, users }) => {
  let userIds = [];

  if (workspace) {
    const query = { workspace };

    if (users?.length) {
      query.user = { $in: users.filter(objectId.isObjectId) };
    }

    const memberships = await membershipRepository.getAllMemberships(query);

    userIds = memberships.map((membership) => membership.user?._id);
  } else if (users?.length) {
    userIds = users;
  }

  userIds = [...new Set(userIds.filter(objectId.isObjectId).map((id) => String(objectId.toObjectId(id))))];

  if (!userIds.length) {
    return [];
  }

  const existingUsers = await userRepository.getUsersByIds(userIds);

  return existingUsers.map((user) => user._id);
};
