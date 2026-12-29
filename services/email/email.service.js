const lodash = require("lodash");

const env = require("../../config/env");

// Handlers
const emailHandler = require("../../jobs/handlers/email.handler");

// Queue email
const queueEmail = async ({ to, subject, template, context = {}, jobOptions = {} }) => {
  if (!to) {
    console.warn({ template }, "Email skipped: no recipient");
    return null;
  }

  const payload = {
    to,
    subject,
    template,
    context,
  };

  try {
    return await emailHandler.publish(payload, jobOptions);
  } catch (err) {
    console.error({ err, to, template }, "Failed to queue email");

    throw err;
  }
};

// Generate dashboard links
const link = (pathname, params = {}) => {
  const url = new URL(pathname, env.APP_URL);

  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  return url.toString();
};

// Public API

exports.sendVerificationEmail = (data) => {
  return queueEmail({
    to: data.email,
    subject: `[${env.APP_NAME}] Email verification`,
    template: "email-verification",
    context: {
      name: lodash.startCase(data.name),
      otp: data.otp,
      expiresIn: data.expiresIn,
    },
  });
};

exports.sendWelcomeEmail = ({ to, name, message, actionUrl, actionLabel = "Open dashboard" }) => {
  return queueEmail({
    to,
    subject: `Welcome to ${env.APP_NAME}`,
    template: "welcome",
    context: {
      appName: env.APP_NAME,
      name,
      dashboardUrl: env.APP_URL,
    },
  });
};

exports.sendPasswordResetEmail = ({ user, token }) => {
  return queueEmail({
    to: user.email,
    subject: `Reset your ${env.app.name} password`,
    template: "reset-password",
    context: {
      name: user.name,
      resetUrl: link("/reset-password", { token }),
      expiresIn: env.tokens.passwordResetExpiresIn,
    },
  });
};

exports.sendWorkspaceInvitation = ({ email, token, workspace, inviter, invitee, role }) => {
  return queueEmail({
    to: email,
    subject: `${inviter.name} invited you to ${workspace.name}`,
    template: "workspace-invitation",
    context: {
      workspaceName: workspace.name,
      inviterName: inviter.name,
      inviteeName: invitee.name,
      appName: env.APP_NAME,
      role,
      invitationUrl: link("/invitations/accept", { token }),
      expiresIn: env.tokens.invitationExpiresIn,
    },
  });
};

exports.sendNewConversationEmail = ({ to, workspace, website, visitor, conversationId, preview }) => {
  return queueEmail({
    to,
    subject: `New chat in ${workspace.name}`,
    template: "new-conversation",
    context: {
      workspaceName: workspace.name,
      websiteName: website?.name || "your website",
      visitorName: visitor.name || "A visitor",
      visitorEmail: visitor.email || null,
      preview: preview || "No message preview available.",
      conversationUrl: link(`/workspaces/${workspace._id}/conversations/${conversationId}`),
    },
  });
};

exports.sendConversationNotification = ({ to, workspace, visitor, conversationId, preview }) => {
  return queueEmail({
    to,
    subject: `New message from ${visitor.name || "a visitor"}`,
    template: "new-message",
    context: {
      workspaceName: workspace.name,
      visitorName: visitor.name || "A visitor",
      preview: preview || "",
      conversationUrl: link(`/workspaces/${workspace._id}/conversations/${conversationId}`),
    },
  });
};

exports.sendGenericNotification = ({ to, title, message, actionUrl, actionLabel = "Open dashboard" }) => {
  return queueEmail({
    to,
    subject: title,
    template: "notification",
    context: {
      title,
      message,
      actionUrl,
      actionLabel,
    },
  });
};
