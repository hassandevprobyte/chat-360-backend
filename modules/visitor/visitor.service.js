const lodash = require("lodash");
const { UAParser } = require("ua-parser-js");

// Repositories
const visitorRepository = require("./visitor.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./visitor.schema");
const visitorValidation = require("./visitor.validation");
const websiteValidation = require("../website/website.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const widgetValidation = require("../widget/widget.validation");

// Realtime
const presence = require("../../realtime/presence");
const emitters = require("../../realtime/emitters");

// Jobs
const webhookHandler = require("../../jobs/handlers/webhook.handler");

// Common
const generators = require("../../common/generators");
const { SOCKET_EVENTS, WEBHOOK_EVENTS } = require("../../common/constants");
const { cleanText, safePageUrl } = require("../../common/utils/sanitize");

exports.getAllVisitors = async (filters) => {
  return visitorRepository.getAllVisitors(filters);
};

exports.getVisitorsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [visitors, totalCount] = await Promise.all([visitorRepository.getVisitorsWithPagination(filters, offset, pageSize, sort), visitorRepository.getVisitorsCount(filters)]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: visitors, meta };
};

exports.getVisitorById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getVisitorById);

  return visitorValidation.throwErrorIfVisitorDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

const ID_ATTEMPTS = 5;

// The unique index refuses an ID already in use, so a clash just draws another one
const insertVisitor = async (workspace, set, now, attempt = 1) => {
  const anonymousId = generators.generateRandomCode({ prefix: "v", length: 10 });
  const resumeKey = generators.generateRandomToken({ prefix: "visitor", bytes: 16 });

  try {
    return await visitorRepository.upsertVisitor({ resumeKey }, { $set: set, $setOnInsert: { workspace, anonymousId, firstSeenAt: now } });
  } catch (error) {
    if (error.code !== 11000 || attempt >= ID_ATTEMPTS) {
      throw error;
    }

    return insertVisitor(workspace, set, now, attempt + 1);
  }
};

exports.createVisitor = async (payload, req) => {
  const validatedPayload = joi.validate(payload, joiSchema.createVisitor);

  const now = new Date();

  const [workspace, website] = await Promise.all([
    workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
    websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
  ]);

  if (validatedPayload.widget) {
    await widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(validatedPayload.widget, validatedPayload.workspace, validatedPayload.website);
  }

  // The widget sends back the key it was given, under the name anonymousId
  const returningVisitor = validatedPayload.anonymousId ? await visitorRepository.getVisitorByResumeKey(validatedPayload.workspace, validatedPayload.anonymousId) : null;

  const userAgent = req.headers["user-agent"] || "";
  const parser = new UAParser(userAgent);

  const set = {
    website: validatedPayload.website,
    widget: validatedPayload.widget,
    lastSeenAt: now,
    lastActiveAt: now,
    isOnline: true,
    browser: parser.getBrowser() || "Unknown",
    operatingSystem: parser.getOS() || "Unknown",
    device: parser.getDevice() || "Unknown",
  };

  if (validatedPayload.currentPage) {
    set.currentPage = safePageUrl(validatedPayload.currentPage);
  }
  if (validatedPayload.referrer) {
    set.referrer = safePageUrl(validatedPayload.referrer);
  }
  if (validatedPayload.language) {
    set.language = cleanText(validatedPayload.language, { maxLength: 16 });
  }

  const visitor = returningVisitor
    ? await visitorRepository.updateVisitorById(returningVisitor._id, { $set: set, $inc: { sessionCount: 1 } })
    : await insertVisitor(validatedPayload.workspace, set, now);

  await presence.setVisitorOnline(validatedPayload.workspace, visitor._id).catch(() => {});

  emitters.toWorkspace(validatedPayload.workspace, SOCKET_EVENTS.VISITOR_ONLINE, {
    visitorId: String(visitor._id),
    title: visitor.title || null,
    currentPage: visitor.currentPage || null,
  });

  if (visitor.sessionCount === 1) {
    await webhookHandler.publish({
      workspace,
      website,
      event: WEBHOOK_EVENTS.VISITOR_CREATED,
      data: visitor,
    });
  }

  return visitor;
};

exports.updateVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateVisitor);

  const existingVisitor = await visitorValidation.throwErrorIfVisitorDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
  const updatePayload = {};

  if (validatedPayload.widget && validatedPayload.widget !== String(existingVisitor?.widget?._id)) {
    await widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspaceAndWebsite(
      validatedPayload.widget,
      String(existingVisitor?.workspace?._id),
      String(existingVisitor?.website?._id),
    );
    updatePayload.widget = validatedPayload.widget;
  }

  if (validatedPayload.title && validatedPayload.title !== existingVisitor?.title) {
    updatePayload.title = validatedPayload.title;
  }

  if (validatedPayload.email && validatedPayload.email !== existingVisitor?.email) {
    updatePayload.email = validatedPayload.email;
  }

  if (validatedPayload.phone && validatedPayload.phone !== existingVisitor?.phone) {
    updatePayload.phone = validatedPayload.phone;
  }

  if (validatedPayload.isIdentified !== undefined && validatedPayload.isIdentified !== existingVisitor?.isIdentified) {
    updatePayload.isIdentified = validatedPayload.isIdentified;
  }

  if (validatedPayload.currentPage && validatedPayload.currentPage !== existingVisitor?.currentPage) {
    updatePayload.currentPage = validatedPayload.currentPage;
  }

  if (validatedPayload.referrer && validatedPayload.referrer !== existingVisitor?.referrer) {
    updatePayload.referrer = validatedPayload.referrer;
  }

  if (validatedPayload.browser && validatedPayload.browser !== existingVisitor?.browser) {
    updatePayload.browser = validatedPayload.browser;
  }

  if (validatedPayload.operatingSystem && validatedPayload.operatingSystem !== existingVisitor?.operatingSystem) {
    updatePayload.operatingSystem = validatedPayload.operatingSystem;
  }

  if (validatedPayload.device && validatedPayload.device !== existingVisitor?.device) {
    updatePayload.device = validatedPayload.device;
  }

  if (validatedPayload.country && validatedPayload.country !== existingVisitor?.country) {
    updatePayload.country = validatedPayload.country;
  }

  if (validatedPayload.language && validatedPayload.language !== existingVisitor?.language) {
    updatePayload.language = validatedPayload.language;
  }

  if (validatedPayload.firstSeenAt && validatedPayload.firstSeenAt !== existingVisitor?.firstSeenAt) {
    updatePayload.firstSeenAt = validatedPayload.firstSeenAt;
  }

  if (validatedPayload.lastSeenAt && validatedPayload.lastSeenAt !== existingVisitor?.lastSeenAt) {
    updatePayload.lastSeenAt = validatedPayload.lastSeenAt;
  }

  if (validatedPayload.lastActiveAt && validatedPayload.lastActiveAt !== existingVisitor?.lastActiveAt) {
    updatePayload.lastActiveAt = validatedPayload.lastActiveAt;
  }

  if (validatedPayload.isOnline !== undefined && validatedPayload.isOnline !== existingVisitor?.isOnline) {
    updatePayload.isOnline = validatedPayload.isOnline;
  }

  if (validatedPayload.sessionCount && validatedPayload.sessionCount !== existingVisitor?.sessionCount) {
    updatePayload.sessionCount = validatedPayload.sessionCount;
  }

  if (validatedPayload.metadata && !lodash.isEqual(validatedPayload.metadata, existingVisitor?.metadata)) {
    updatePayload.metadata = validatedPayload.metadata;
  }

  if (!Object.keys(updatePayload).length) return existingVisitor;

  const visitor = await visitorRepository.updateVisitorById(validatedPayload.id, updatePayload);

  await webhookHandler.publish({
    workspace: existingVisitor?.workspace,
    website: existingVisitor?.website,
    event: WEBHOOK_EVENTS.VISITOR_UPDATED,
    data: visitor,
  });

  return visitor;
};

exports.deleteVisitor = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getVisitorById);

  await visitorValidation.throwErrorIfVisitorDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);

  await visitorRepository.deleteVisitorById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
