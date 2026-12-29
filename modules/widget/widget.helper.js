const Boom = require("@hapi/boom");

// Validations
const widgetValidation = require("./widget.validation");
const websiteValidation = require("../website/website.validation");
const workspaceValidation = require("../workspace/workspace.validation");

// Rnvironment Variables
const env = require("../../config/env");

// Commons
const { MESSAGE, STATUSES, TIMEZONE, LOCALES } = require("../../common/constants");
const sanitize = require("../../common/utils/sanitize");
const hashing = require("../../common/utils/hashing");

const fileUrl = (file) => (file?.filePath ? `${env.BASE_URL}/${file.filePath}` : null);

exports.buildEmbedSnippet = (publicKey, widgetUrl = env.BASE_URL) => {
  return `<script src="${widgetUrl}/public/embed/widget.js" data-widget="${publicKey}" async></script>`;
};

exports.transformWidget = (widget) => {
  return {
    id: String(widget?._id || widget?.id),
    workspace: widget?.workspace,
    website: widget?.website,
    title: widget?.title,
    publicKey: widget?.publicKey,
    isActive: widget?.isActive !== false,
    settings: widget?.settings || {},
    embedSnippet: exports.buildEmbedSnippet(widget?.publicKey),
    createdAt: widget?.createdAt,
    updatedAt: widget?.updatedAt,
  };
};

exports.resolveByPublicKey = async (publicKey) => {
  const widget = await widgetValidation.throwErrorIfWidgetPublicKeyDoesNotExist(publicKey);

  // if (!hashing.compare(publicKey, widget.publicKey)) {
  //   throw Boom.conflict(MESSAGE.error.auth.forbidden);
  // }

  if (publicKey !== widget.publicKey) {
    throw Boom.conflict(MESSAGE.error.auth.forbidden);
  }

  if (!widget.isActive) {
    throw Boom.conflict(MESSAGE.error.widget.inActive);
  }

  const [workspace, website] = await Promise.all([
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

exports.resolveByIds = async ({ workspaceId, websiteId, widgetId }) => {
  const [workspace, website, widget] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(workspaceId),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(websiteId, workspaceId),
    widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(widgetId, workspaceId, websiteId),
  ]);

  return { workspace, website, widget };
};

exports.requestOriginHost = (req) => {
  const origin = req.get("origin") || req.get("referer") || "";

  return origin ? sanitize.originToHost(origin) : null;
};

// The chat window runs in a frame on our own widget domain
exports.isWidgetHost = (originHost) => originHost === new URL(env.WIDGET_URL).hostname;

exports.isOriginAllowed = (website, originHost) => {
  const domains = [website.domain, ...(website.allowedDomains || [])];

  return domains.some((allowed) => sanitize.domainMatches(originHost, allowed));
};

exports.assertOriginAllowed = async (website, req) => {
  if (!website) {
    throw Boom.badRequest("Website is required");
  }

  if (website?.settings && website?.settings?.enforceOriginCheck === false) {
    return true;
  }

  const origin = exports.requestOriginHost(req);

  if (!origin) {
    throw Boom.badRequest("Origin is required");
  }

  await websiteValidation.throwErrorIfAllowedDomainDoesNotExist(website._id, origin);

  return origin;
};

exports.transformPublicWidgetConfig = (widget, { website, isOnline = false, agents = 0 } = {}) => {
  const settings = widget?.settings || {};
  const branding = settings?.branding || {};
  const style = settings?.style || {};
  const message = settings?.message || {};
  const header = settings?.header || {};
  const launcher = settings?.launcher || {};
  const preChatForm = settings?.preChatForm || {};
  const businessHours = settings?.businessHours || {};

  return {
    title: widget?.title,
    publicKey: widget?.publicKey,
    style: {
      primaryColor: style?.primaryColor,
      launcherColor: style?.launcherColor,
      textColor: style?.textColor,
      position: style?.position,
      offsetX: style?.offsetX,
      offsetY: style?.offsetY,
    },
    message: {
      welcome: message?.welcome,
      offline: message?.offline,
    },
    header: {
      logo: fileUrl(header?.logo),
      avatar: fileUrl(header?.avatar),
      title: header?.title,
      subtitle: header?.subtitle,
    },
    launcher: {
      textEnabled: Boolean(launcher.textEnabled),
      text: launcher?.text,
      icon: launcher?.icon,
    },
    preChatForm: {
      enabled: Boolean(preChatForm.enabled),
      fields: (preChatForm.fields || []).map((f) => ({ key: f.key, label: f.label, required: Boolean(f.required) })),
    },
    businessHours: {
      enabled: Boolean(businessHours.enabled),
      timezone: businessHours?.timezone || TIMEZONE.UTC,
      days: businessHours?.days || {},
    },
    branding: {
      showBranding: Boolean(branding.showBranding),
      logo: fileUrl(branding?.logo),
      text: branding?.text || null,
      url: branding?.url || null,
    },
    behaviour: {
      locale: settings.locale || LOCALES.EN_US,
      soundNotification: Boolean(settings.soundNotification),
      showTypingIndicator: Boolean(settings.showTypingIndicator),
      showAgentAvailability: Boolean(settings.showAgentAvailability),
      fileUploadEnabled: Boolean(settings.fileUploadEnabled),
      showQuickReplies: Boolean(settings.showQuickReplies),
    },
    availability: {
      isOnline: Boolean(isOnline),
      agentsOnline: agents,
    },
    website: {
      title: website?.title,
      domain: website?.domain,
    },
  };
};
