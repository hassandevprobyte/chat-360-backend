const dns = require("node:dns");
const net = require("node:net");
const { Agent, fetch } = require("undici");
const ipaddr = require("ipaddr.js");

const REQUEST_TIMEOUT = 10000;

const isPublicIp = (address) => {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
};

const secureLookup = (hostname, options, callback) => {
  const lookupOptions = typeof options === "object" && options !== null ? options : { family: typeof options === "number" ? options : 0 };

  dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) {
      return callback(error);
    }

    if (!addresses?.length || addresses.some(({ address }) => !isPublicIp(address))) {
      return callback(new Error("Webhook destination contains a non-public IP address"));
    }

    const filteredAddresses = lookupOptions.family ? addresses.filter(({ family }) => family === lookupOptions.family) : addresses;

    if (!filteredAddresses.length) {
      return callback(new Error("No valid IP address found"));
    }

    if (lookupOptions.all) {
      return callback(null, filteredAddresses);
    }

    const { address, family } = filteredAddresses[0];

    return callback(null, address, family);
  });
};

const parseUrl = (url) => {
  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("Invalid webhook URL");
  }

  if (parsedUrl.protocol !== "https:") {
    throw new Error("Webhook URL must use HTTPS");
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error("Webhook URL cannot contain credentials");
  }

  if (parsedUrl.port && parsedUrl.port !== "443") {
    throw new Error("Webhook URL must use port 443");
  }

  if (net.isIP(parsedUrl.hostname.replace(/^\[|\]$/g, ""))) {
    throw new Error("Webhook URL must use a hostname, not an IP address");
  }

  return parsedUrl;
};

module.exports = async (url, options = {}) => {
  const parsedUrl = parseUrl(url);

  const dispatcher = new Agent({
    connect: {
      lookup: secureLookup,
    },
  });

  try {
    const { dispatcher: _, redirect: __, ...requestOptions } = options;

    const response = await fetch(parsedUrl.href, {
      ...requestOptions,
      dispatcher,
      redirect: "manual",
      signal: options.signal || AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    const body = await response.text();

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      body,
    };
  } finally {
    await dispatcher.close();
  }
};
