// Repositories
const messageRepository = require("./message.repository");

// Environment Variables
const env = require("../../config/env");

// Configs
const redis = require("../../config/redis");

exports.getWidgetCache = async (publicKey) => {
  try {
    const key = redis.redisKey(["widget", "config", publicKey]);
    const data = await redis.getKey({ key });

    return data;
  } catch (error) {
    console.log("Widget config cache read failed");
    return null;
  }
};

exports.setWidgetCache = async (publicKey, value, ttl = env.TTL.WIDGET_CONFIG_CACHE) => {
  try {
    const key = redis.redisKey(["widget", "config", publicKey]);
    await redis.setKey({ key, value, expiresIn: ttl });
  } catch (error) {
    console.log("Widget config cache write failed");
  }
};

exports.deleteWidgetCache = async (publicKey) => {
  if (!publicKey) return;
  try {
    const key = redis.redisKey(["widget", "config", publicKey]);
    await redis.deleteKey({ key });
  } catch (error) {
    console.log("Widget config cache invalidation failed");
  }
};

exports.deleteWidgetCacheForWebsite = async (workspaceId, websiteId) => {
  try {
    const widgets = await messageRepository.getPublicKeysByworkspaceIdAndWebsiteId(workspaceId, websiteId);

    await Promise.all(widgets.map(({ publicKey }) => exports.deleteWidgetCache(publicKey)));
  } catch (error) {
    console.error("Website widget cache invalidation failed:", error);
  }
};
