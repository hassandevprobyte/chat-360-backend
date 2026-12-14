const Boom = require("@hapi/boom");

// Validations
const widgetValidation = require("./widget.validation");
const websiteValidation = require("../website/website.validation");
const workspaceValidation = require("../workspace/workspace.validation");

// Rnvironment Variables
const env = require("../../config/env");

// Common
const { MESSAGE, STATUSES, TIMEZONE, LOCALES } = require("../../common/constants");

// Utils
const sanitize = require("../../common/utils/sanitize");
const encryption = require("../../common/utils/encryption");

exports.buildEmbedSnippet = (publicKey, widgetUrl = env.WIDGET_URL) => {
  return `<script src="${widgetUrl}/embed/widget.js" data-widget="${publicKey}" async></script>`;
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
      logo: `${env.BASE_URL}/${header?.logo?.filePath}` || null,
      avatar: `${env.BASE_URL}/${header?.avatar?.filePath}` || null,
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
      logo: `${env.BASE_URL}/${branding?.logo?.filePath}` || null,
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
