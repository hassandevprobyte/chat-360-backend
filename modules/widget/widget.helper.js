const Boom = require("@hapi/boom");

// Validations
const widgetValidation = require("./widget.validation");
const websiteValidation = require("../website/website.validation");
const workspaceValidation = require("../workspace/workspace.validation");

// Rnvironment Variables
const env = require("../../config/env");

// Common
const { MESSAGE, STATUSES } = require("../../common/constants");

// Utils
const sanitize = require("../../common/utils/sanitize");
const encryption = require("../../common/utils/encryption");

exports.serializePublicWidgetConfig = (widget, { website, isOnline = false, agents = 0 } = {}) => {
  const settings = widget.settings || {};
  const branding = settings.branding || {};
  const preChatForm = settings.preChatForm || {};
  const hours = settings.businessHours || {};

  return {
    publicKey: widget.publicKey,
    name: widget.name,
    appearance: {
      primaryColor: settings.primaryColor,
      launcherColor: settings.launcherColor,
      textColor: settings.textColor,
      position: settings.position,
      offsetX: settings.offsetX,
      offsetY: settings.offsetY,
      logo: settings.logo || null,
      avatar: settings.avatar || null,
      launcherText: settings.launcherText || null,
    },
    content: {
      headerTitle: settings.headerTitle,
      headerSubtitle: settings.headerSubtitle,
      welcomeMessage: settings.welcomeMessage,
      offlineMessage: settings.offlineMessage,
    },
    behaviour: {
      soundNotification: Boolean(settings.soundNotification),
      fileUploadEnabled: Boolean(settings.fileUploadEnabled),
      showAgentAvailability: Boolean(settings.showAgentAvailability),
    },
    preChatForm: {
      enabled: Boolean(preChatForm.enabled),
      fields: (preChatForm.fields || []).map((f) => ({ key: f.key, label: f.label, required: Boolean(f.required) })),
    },
    businessHours: {
      enabled: Boolean(hours.enabled),
      timezone: hours.timezone || "UTC",
      days: hours.days || {},
    },
    branding: {
      showBranding: branding.showBranding !== false,
      brandingText: branding.brandingText || null,
      brandingUrl: branding.brandingUrl || null,
    },
    availability: {
      isOnline: Boolean(isOnline),
      agentsOnline: agents,
    },
    website: website ? { name: website.name } : null,
  };
};

exports.buildEmbedSnippet = (publicKey, widgetUrl = env.WIDGET_URL) => {
  return `<script src="${widgetUrl}/widget.js" data-widget="${publicKey}" async></script>`;
};

exports.serializeWidget = (widget) => {
  return {
    id: String(widget._id || widget.id),
    workspaceId: String(widget.workspace),
    websiteId: String(widget.website),
    name: widget.name,
    publicKey: widget.publicKey,
    isActive: widget.isActive !== false,
    settings: widget.settings || {},
    embedSnippet: exports.buildEmbedSnippet(widget.publicKey),
    createdAt: widget.createdAt,
    updatedAt: widget.updatedAt,
  };
};

exports.resolveByPublicKey = async (publicKey) => {
  const widget = await widgetValidation.throwErrorIfWidgetPublicKeyDoesNotExist(publicKey);

  if (encryption.decrypt(widget.publicKey) !== encryption.decrypt(publicKey)) {
    throw Boom.conflict(MESSAGE.error.auth.forbidden);
  }

  if (!widget.isActive) {
    throw Boom.conflict(MESSAGE.error.widget.inActive);
  }

  const [website, workspace] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(String(widget?.workspace?._id)),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(String(widget?.website?._id), String(widget?.workspace?._id)),
  ]);

  if (website.status !== STATUSES.WEBSITE.ACTIVE) {
    throw Boom.conflict(MESSAGE.error.website.inActive);
  }

  if (workspace.status !== STATUSES.WEBSITE.ACTIVE) {
    throw Boom.conflict(MESSAGE.error.workspace.currentStatus(workspace.status));
  }

  return { widget, website, workspace };
};

exports.resolveByIds = async ({ ws, site, wid }) => {
  const [workspace, website, widget] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(ws),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(site, ws),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(wid, ws, site),
  ]);

  return { workspace, website, widget };
};

exports.requestOriginHost = (req) => {
  const origin = req.get("origin") || req.get("referer") || "";
  return origin ? sanitize.originToHost(origin) : null;
};

exports.assertOriginAllowed = async (website, req) => {
  const origin = exports.requestOriginHost(req);

  await websiteValidation.throwErrorIfAllowedDomainDoesNotExist(String(website._id), origin);

  return origin;
};

exports.transformPublicWidgetConfig = (widget, { website, isOnline = false, agents = 0 } = {}) => {
  const settings = widget.settings || {};
  const branding = settings.branding || {};
  const style = settings.style || {};
  const message = settings.message || {};
  const header = settings.header || {};
  const launcher = settings.launcher || {};
  const preChatForm = settings.preChatForm || {};
  const businessHours = settings.businessHours || {};

  return {
    publicKey: widget.publicKey,
    name: widget.name,
    style: {
      primaryColor: style.primaryColor,
      launcherColor: style.launcherColor,
      textColor: style.textColor,
      position: style.position,
      offsetX: style.offsetX,
      offsetY: style.offsetY,
    },
    message: {
      welcomeMessage: message.welcomeMessage,
      offlineMessage: message.offlineMessage,
    },
    header: {
      logo: header.logo,
      avatar: header.avatar,
      title: header.title,
      subtitle: header.subtitle,
    },
    launcher: {
      textEnabled: launcher.textEnabled,
      text: launcher.text,
      icon: launcher.icon,
    },
    preChatForm: {
      enabled: Boolean(preChatForm.enabled),
      fields: (preChatForm.fields || []).map((f) => ({ key: f.key, label: f.label, required: Boolean(f.required) })),
    },
    businessHours: {
      enabled: Boolean(businessHours.enabled),
      timezone: businessHours.timezone || "UTC",
      days: businessHours.days || {},
    },
    branding: {
      showBranding: branding.showBranding !== false,
      logo: branding.logo || null,
      text: branding.text || null,
      url: branding.url || null,
    },
    behaviour: {
      locale: settings.locale,
      soundNotification: Boolean(settings.soundNotification),
      showTypingIndicator: Boolean(settings.showTypingIndicator),
      showAgentAvailability: Boolean(settings.showAgentAvailability),
      fileUploadEnabled: Boolean(settings.fileUploadEnabled),
      showQuickReplies: Boolean(settings.showQuickReplies),
    },
    availability: {
      // Aggregate only - never the identity of who is online.
      isOnline: Boolean(isOnline),
      agentsOnline: agents,
    },
    website: {
      title: website.title,
      domain: website.domain,
    },
  };
};
