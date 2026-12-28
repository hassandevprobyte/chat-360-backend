// Helpers
const emailHelpers = require("../../services/email/email.helper");

// Environment Variables
const env = require("../../config/env");

module.exports = async (job) => {
  const { to, subject, template, context = {} } = job.data.payload;

  const html = emailHelpers.render(template, { ...context, subject });

  const emailMessage = {
    from: env.SMTP.FROM,
    to,
    subject,
    html,
    text: emailHelpers.toPlainText(html),
  };

  const smtp = {
    host: env.SMTP.HOST,
    port: env.SMTP.PORT,
    user: env.SMTP.USER,
    pass: env.SMTP.PASSWORD,
  };

  const { messageId, accepted } = await emailHelpers.sendMail(emailMessage, smtp);

  return { messageId, accepted };
};
