// Services
const emailHelpers = require("../../common/helpers/emailHelpers");

module.exports = async (job) => {
  const { emailMessage, smtp } = job.data.payload;

  return emailHelpers.sendMail(emailMessage, smtp);
};
