const UAParser = require("ua-parser-js");

exports.getDeviceInfo = (req) => {
  const userAgent = req.headers["user-agent"]?.trim() || null;

  const result = new UAParser(userAgent || "").getResult();

  return {
    userAgent,
    device: {
      browser: {
        name: result.browser.name || "Unknown",
        version: result.browser.version || null,
      },
      os: {
        name: result.os.name || "Unknown",
        version: result.os.version || null,
      },
      type: result.device.type || "desktop",
      vendor: result.device.vendor || null,
      model: result.device.model || null,
    },
  };
};

exports.getIpAddress = (req) => {
  return req.ip || req.socket?.remoteAddress || null;
};
