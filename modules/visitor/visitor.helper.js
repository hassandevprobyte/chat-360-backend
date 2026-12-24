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
