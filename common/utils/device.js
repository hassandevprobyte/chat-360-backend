const UAParser = require("ua-parser-js");

exports.getDeviceInfo = (req) => {
  const userAgent = req.headers["user-agent"] || null;

  const parser = new UAParser(userAgent || "");
  const result = parser.getResult();

  return {
    userAgent,
    device: {
      browser: {
        name: result.browser.name || null,
        version: result.browser.version || null,
      },
      os: {
        name: result.os.name || null,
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
