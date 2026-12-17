// Configs
const env = require("../config/env");
const redis = require("../config/redis");

// Common
const { STATUSES } = require("../common/constants");

const statusKey = (workspaceId, userId) => redis.redisKey("presence", String(workspaceId), String(userId));
const membersKey = (workspaceId) => redis.redisKey("presence", "members", String(workspaceId));
const socketsKey = (workspaceId, userId) => redis.redisKey("presence", "sockets", String(workspaceId), String(userId));

const setStatus = async (workspaceId, userId, status = STATUSES.PRESENCE.ONLINE) => {
  const value = { status, updatedAt: new Date().toISOString() };
  await Promise.all([
    redis.setKey({ key: statusKey(workspaceId, userId), value, expiresIn: env.TTL.PRESENCE }),
    redis.getRedis().sadd(membersKey(workspaceId), String(userId)),
    redis.getRedis().expire(membersKey(workspaceId), 86400),
  ]);
  return status;
};

const heartbeat = async (workspaceId, userId) => {
  const current = await redis.getKey({ key: statusKey(workspaceId, userId) });
  const status = current ? JSON.parse(current).status : STATUSES.PRESENCE.ONLINE;
  return setStatus(workspaceId, userId, status);
};

const getStatus = async (workspaceId, userId) => {
  const raw = await redis.getKey({ key: statusKey(workspaceId, userId) });
  if (!raw) return { status: STATUSES.PRESENCE.OFFLINE, updatedAt: null };
  try {
    return JSON.parse(raw);
  } catch (err) {
    return { status: STATUSES.PRESENCE.OFFLINE, updatedAt: null };
  }
};

const listWorkspacePresence = async (workspaceId) => {
  const redis = redis.getRedis();
  const userIds = await redis.smembers(membersKey(workspaceId));
  if (!userIds.length) return [];

  const values = await redis.mget(userIds.map((id) => statusKey(workspaceId, id)));
  const stale = [];
  const presence = [];

  userIds.forEach((userId, index) => {
    const raw = values[index];
    if (!raw) {
      stale.push(userId);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      presence.push({ userId, status: parsed.status, updatedAt: parsed.updatedAt });
    } catch (err) {
      stale.push(userId);
    }
  });

  if (stale.length) {
    redis.srem(membersKey(workspaceId), ...stale).catch(() => {});
  }
  return presence;
};

const countOnlineAgents = async (workspaceId) => {
  const presence = await listWorkspacePresence(workspaceId);
  return presence.filter((p) => p.status === STATUSES.PRESENCE.ONLINE).length;
};

const registerSocket = async (workspaceId, userId, socketId) => {
  await redis.getRedis().sadd(socketsKey(workspaceId, userId), socketId);
  await redis.getRedis().expire(socketsKey(workspaceId, userId), 86400);
  return redis.getRedis().scard(socketsKey(workspaceId, userId));
};

const unregisterSocket = async (workspaceId, userId, socketId) => {
  await redis.getRedis().srem(socketsKey(workspaceId, userId), socketId);
  return redis.getRedis().scard(socketsKey(workspaceId, userId));
};

const clearStatus = async (workspaceId, userId) => {
  await Promise.all([
    redis.deleteKey({ key: statusKey(workspaceId, userId) }),
    redis.getRedis().srem(membersKey(workspaceId), String(userId)),
    redis.deleteKey({ Key: socketsKey(workspaceId, userId) }),
  ]);
};

const visitorKey = (workspaceId, visitorId) => {
  return redis.redisKey("presence", "visitor", String(workspaceId), String(visitorId));
};

const setVisitorOnline = async (workspaceId, visitorId, ttl = env.TTL.PRESENCE) => {
  await redis.setKey({ key: visitorKey(workspaceId, visitorId), value: "1", expiresIn: ttl });
};

const setVisitorOffline = async (workspaceId, visitorId) => {
  await redis.deleteKey({ key: visitorKey(workspaceId, visitorId) });
};

const isVisitorOnline = async (workspaceId, visitorId) => {
  return (await redis.getRedis().exists(visitorKey(workspaceId, visitorId))) === 1;
};

module.exports = {
  setStatus,
  heartbeat,
  getStatus,
  listWorkspacePresence,
  countOnlineAgents,
  registerSocket,
  unregisterSocket,
  clearStatus,
  setVisitorOnline,
  setVisitorOffline,
  isVisitorOnline,
  _keys: { statusKey, membersKey, socketsKey, visitorKey },
  _logger: console,
};
