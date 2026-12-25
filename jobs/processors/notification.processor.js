// Services
const notificationService = require("../../modules/notification/notification.service");

// Common
const sanitize = require("../../common/utils/sanitize");

// Helpers
const notificationHelpers = require("../../modules/notification/notification.helper");

module.exports = async (job) => {
  const { workspace, users, type, title, message, metadata = {} } = job.data.payload;

  const recipients = await notificationHelpers.resolveRecipients({ workspace, users });

  if (!recipients.length) {
    return { notified: 0 };
  }

  await notificationService.createNotification({
    workspace,
    users: recipients,
    type,
    title,
    message: sanitize.cleanText(message || "", { maxLength: 500 }),
    metadata,
  });

  return {
    notified: recipients.length,
  };
};
