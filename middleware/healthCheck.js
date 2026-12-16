const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");

// Config
const redis = require("../config/redis");

// Environment Variables
const env = require("../config/env");

const MONGO_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
  99: "unknown",
};

const getMongoStatus = () => {
  const state = mongoose.connection.readyState;

  return {
    status: state === 1 ? "ok" : "down",
    state: MONGO_STATES[state] || "unknown",
  };
};

const getRedisStatus = async () => {
  if (redis.isRedisDisabled()) {
    return {
      status: "disabled",
      message: "Redis is disabled",
    };
  }

  try {
    const connected = await redis.checkConnection();

    return {
      status: connected ? "ok" : "down",
      message: connected ? "Redis connection is healthy" : "Redis is unavailable",
    };
  } catch (error) {
    return {
      status: "down",
      message: "Redis connection check failed",
    };
  }
};

module.exports = asyncHandler(async (req, res) => {
  const [mongo, redisStatus] = await Promise.all([Promise.resolve(getMongoStatus()), getRedisStatus()]);

  const services = {
    mongo,
    redis: redisStatus,
  };

  const mongoHealthy = mongo.status === "ok";
  const redisHealthy = ["ok", "disabled"].includes(redisStatus.status);

  const healthy = mongoHealthy && redisHealthy;

  const status = healthy ? "healthy" : "degraded";

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      status,
      application: {
        name: env.APP_NAME,
        environment: env.NODE_ENV,
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      services,
    },
  });
});
