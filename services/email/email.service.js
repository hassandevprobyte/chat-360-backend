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

exports.sendVerificationEmail = async (data) => {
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

exports.sendWelcomeEmail = async (data) => {
  return queueEmail({
    to: data.email,
    subject: `Welcome to ${env.APP_NAME}`,
    template: "welcome",
    context: {
      appName: env.APP_NAME,
      name: lodash.startCase(data.name),
      dashboardUrl: env.APP_URL,
    },
  });
};

exports.sendWorkspaceInvitation = async (data) => {
  return queueEmail({
    to: data.email,
    subject: `[${env.APP_NAME}] Invitation to join ${lodash.startCase(data.workspaceName)}`,
    template: "workspace-invitation",
    context: {
      appName: env.APP_NAME,
      inviteeName: data.email.split("@")[0] || "dear",
      inviterName: lodash.startCase(data.inviterName) || "Someone",
      workspaceName: lodash.startCase(data.workspaceName) || "a workspace",
      invitationUrl: data.invitationUrl,
      expiresIn: data.expiresIn,
    },
  });
};

exports.sendNewConversationEmail = async (data) => {
  return queueEmail({
    to: data.email,
    subject: `[${env.APP_NAME}] New conversation`,
    template: "new-conversation",
    context: {
      assigneeName: lodash.startCase(data.assigneeName),
      workspaceName: lodash.startCase(data.workspaceName),
      websiteName: lodash.startCase(data.websiteName) || "Your Website",
      visitorName: lodash.startCase(data.visitorName) || "Anonymous",
      visitorEmail: data.visitorEmail || null,
      message: data.message || null,
      conversationUrl: data.conversationUrl,
    },
  });
};

exports.sendNewMessageEmail = async (data) => {
  return queueEmail({
    to: data.email,
    subject: `[${env.APP_NAME}] New message`,
    template: "new-message",
    context: {
      appName: env.APP_NAME,
      assigneeName: lodash.startCase(data.assigneeName),
      workspaceName: lodash.startCase(data.workspaceName),
      websiteName: lodash.startCase(data.websiteName) || "Your Website",
      visitorName: lodash.startCase(data.visitorName) || "Anonymous",
      visitorEmail: data.visitorEmail || null,
      message: data.message || null,
      conversationUrl: data.conversationUrl,
    },
  });
};

exports.sendPasswordResetEmail = async (data) => {
  return queueEmail({
    to: data.email,
    subject: `[${env.APP_NAME}] Reset password`,
    template: "password-reset",
    context: {
      name: data.name,
      resetUrl: link("/reset-password", { token: data.token }),
      expiresIn: `${env.TTL.PASSWORD_RESET / 60} minutes`,
    },
  });
};

exports.sendConversationNotification = async ({ to, workspace, visitor, conversationId, preview }) => {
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

exports.sendGenericNotification = async ({ to, title, message, actionUrl, actionLabel = "Open dashboard" }) => {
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
