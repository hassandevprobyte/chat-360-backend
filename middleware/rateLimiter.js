const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");

// Environment Variables
const env = require("../config/env");

// Configs
const redis = require("../config/redis");

// Commons
const { RATE_LIMITER } = require("../common/constants");

if (redis.isRedisDisabled()) {
  console.log("Rate limiting is using the in-memory store because Redis is unavailable".bgYellow.black);
}

const buildStore = (prefix) => {
  if (redis.isRedisDisabled()) {
    return undefined;
  }

  const client = redis.getRedis("rate-limit");

  return new RedisStore({
    prefix: `${redis.redisKey("rate-limit", prefix)}:`,
    sendCommand: (command, ...args) => client.call(command, ...args),
  });
};

const createLimiter = ({ windowMs, max, prefix, keyGenerator, skip = () => false, message = "Too many requests. Please slow down." }) => {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: buildStore(prefix),
    keyGenerator,
    skip,
    handler: (req, res) => {
      res.status(429).json({ message });
    },
  });
};

// API Limiter
exports.apiIpLimiter = createLimiter({
  windowMs: env.RATE_LIMIT.WINDOW_MS,
  max: env.RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.API_IP,
  keyGenerator: (req) => {
    return `ip:${ipKeyGenerator(req?.ip)}`;
  },
});

exports.apiUserLimiter = createLimiter({
  windowMs: env.RATE_LIMIT.WINDOW_MS,
  max: env.RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.API_USER,
  keyGenerator: (req) => {
    return `u:${req.context.user._id}`;
  },
  skip: (req) => !req.context?.user,
});

// Auth Limiter
exports.authIpLimiter = createLimiter({
  windowMs: env.AUTH_RATE_LIMIT.WINDOW_MS,
  max: env.AUTH_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.AUTH_IP,
  keyGenerator: (req) => {
    return `ip:${ipKeyGenerator(req?.ip)}`;
  },
  skip: (req) => RATE_LIMITER.SKIP_PATH.AUTH.includes(req.path),
});

exports.authAccountLimiter = createLimiter({
  windowMs: env.AUTH_RATE_LIMIT.WINDOW_MS,
  max: env.AUTH_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.AUTH_ACCOUNT,
  keyGenerator: (req) => {
    const email = String(req?.body?.email || "anon")
      .trim()
      .toLowerCase();

    return `${ipKeyGenerator(req.ip)}:${email}`;
  },
  skip: (req) => RATE_LIMITER.SKIP_PATH.AUTH.includes(req.path),
});

exports.authEmailLimiter = createLimiter({
  windowMs: env.AUTH_RATE_LIMIT.WINDOW_MS,
  max: env.AUTH_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.AUTH_EMAIL,
  keyGenerator: (req) => {
    const email = String(req?.body?.email || "anon")
      .trim()
      .toLowerCase();

    return `email:${email}`;
  },
  skip: (req) => RATE_LIMITER.SKIP_PATH.AUTH.includes(req.path),
});

exports.authRefreshLimiter = createLimiter({
  windowMs: env.AUTH_RATE_LIMIT.WINDOW_MS,
  max: env.AUTH_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.AUTH_REFRESH,
  keyGenerator: (req) => {
    return `ip:${ipKeyGenerator(req.ip)}`;
  },
});

// Public Limiter
exports.publicIpLimiter = createLimiter({
  windowMs: env.PUBLIC_RATE_LIMIT.WINDOW_MS,
  max: env.PUBLIC_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.PUBLIC_IP,

  keyGenerator: (req) => {
    return `ip:${ipKeyGenerator(req.ip)}`;
  },
});

exports.publicVisitorLimiter = createLimiter({
  windowMs: env.PUBLIC_RATE_LIMIT.WINDOW_MS,
  max: env.PUBLIC_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.PUBLIC_VISITOR,

  keyGenerator: (req) => {
    return `v:${req.context.visitor._id}`;
  },

  skip: (req) => !req.context?.visitor,
});

// Visitor Limiter
exports.visitorMessageIpLimiter = createLimiter({
  windowMs: env.VISITOR_RATE_LIMIT.WINDOW_MS,
  max: env.VISITOR_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.VISITOR_MESSAGE_IP,

  keyGenerator: (req) => {
    return `ip:${ipKeyGenerator(req.ip)}`;
  },
});

exports.visitorMessageLimiter = createLimiter({
  windowMs: env.VISITOR_RATE_LIMIT.WINDOW_MS,
  max: env.VISITOR_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.VISITOR_MESSAGE,

  keyGenerator: (req) => {
    return `v:${req.context.visitor._id}`;
  },

  skip: (req) => !req.context?.visitor,
});

// Upload Limiter
exports.uploadIpLimiter = createLimiter({
  windowMs: env.UPLOAD_RATE_LIMIT.WINDOW_MS,
  max: env.UPLOAD_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.UPLOAD_IP,
  keyGenerator: (req) => {
    return `ip:${ipKeyGenerator(req.ip)}`;
  },
});

exports.uploadUserLimiter = createLimiter({
  windowMs: env.UPLOAD_RATE_LIMIT.WINDOW_MS,
  max: env.UPLOAD_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.UPLOAD_USER,
  keyGenerator: (req) => {
    return `u:${req.context.user._id}`;
  },
  skip: (req) => !req.context?.user,
});

exports.uploadVisitorLimiter = createLimiter({
  windowMs: env.UPLOAD_RATE_LIMIT.WINDOW_MS,
  max: env.UPLOAD_RATE_LIMIT.MAX,
  prefix: RATE_LIMITER.PREFIX.UPLOAD_VISITOR,
  keyGenerator: (req) => {
    return `v:${req.context.visitor._id}`;
  },
  skip: (req) => !req.context?.visitor,
});
