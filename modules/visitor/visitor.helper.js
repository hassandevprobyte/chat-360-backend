const Boom = require("@hapi/boom");
const jwt = require("jsonwebtoken");

// Environment Variables
const env = require("../../config/env");

// Common
const { MESSAGE } = require("../../common/constants");

exports.signVisitorToken = ({ visitorId, workspaceId, websiteId, widgetId, anonymousId }) => {
  return jwt.sign(
    {
      sub: String(visitorId),
      typ: "visitor",
      ws: String(workspaceId),
      site: String(websiteId),
      wid: String(widgetId),
      aid: anonymousId,
    },
    env.JWT.WIDGET_TOKEN_SECRET,
    { expiresIn: env.JWT.WIDGET_TOKEN_EXPIRES_IN, issuer: env.APP_NAME },
  );
};

exports.verifyVisitorToken = (token) => {
  try {
    const payload = jwt.verify(token, env.JWT.WIDGET_TOKEN_SECRET, { issuer: env.APP_NAME });

    if (payload.typ !== "visitor") {
      throw Boom.forbidden(MESSAGE.error.auth.forbidden);
    }

    return payload;
  } catch (err) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }
};

exports.transformVisitor = (visitor) => {
  if (!visitor) return null;
  return {
    id: String(visitor._id || visitor.id),
    anonymousId: visitor.anonymousId,
    name: visitor.name || null,
    email: visitor.email || null,
    phone: visitor.phone || null,
    isIdentified: Boolean(visitor.isIdentified),
    isOnline: Boolean(visitor.isOnline),
    currentPage: visitor.currentPage || null,
    referrer: visitor.referrer || null,
    browser: visitor.browser || null,
    operatingSystem: visitor.operatingSystem || null,
    device: visitor.device || null,
    country: visitor.country || null,
    language: visitor.language || null,
    sessionCount: visitor.sessionCount || 1,
    metadata: visitor.metadata || {},
    firstSeenAt: visitor.firstSeenAt,
    lastSeenAt: visitor.lastSeenAt,
    lastActiveAt: visitor.lastActiveAt,
  };
};

exports.transformVisitorSummary = (visitor) => {
  if (!visitor) return null;
  return {
    id: String(visitor._id || visitor.id),
    name: visitor.name || null,
    email: visitor.email || null,
    isOnline: Boolean(visitor.isOnline),
    country: visitor.country || null,
    device: visitor.device || null,
  };
};

exports.transformSelfVisitor = (visitor) => {
  if (!visitor) return null;
  return {
    id: String(visitor._id || visitor.id),
    anonymousId: visitor.anonymousId,
    name: visitor.name || null,
    email: visitor.email || null,
    phone: visitor.phone || null,
    isIdentified: Boolean(visitor.isIdentified),
  };
};
