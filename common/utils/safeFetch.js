const dns = require("node:dns");
const net = require("node:net");
const { Agent } = require("undici");
const ipaddr = require("ipaddr.js");

const isPublicIp = (address) => {
  try {
    const parsed = ipaddr.process(address);

    // Only globally routable unicast addresses are allowed.
    return parsed.range() === "unicast";
  } catch {
    return false;
  }
};

const secureLookup = (hostname, options, callback) => {
  const lookupOptions = typeof options === "object" && options !== null ? options : {};

  dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) {
      return callback(error);
    }

    if (!addresses.length || addresses.some(({ address }) => !isPublicIp(address))) {
      return callback(new Error("Webhook destination contains a non-public IP address"));
    }

    const filteredAddresses = lookupOptions.family ? addresses.filter(({ family }) => family === lookupOptions.family) : addresses;

    if (!filteredAddresses.length) {
      return callback(new Error("No valid IP address found"));
    }

    if (lookupOptions.all) {
      return callback(null, filteredAddresses);
    }

    const selected = filteredAddresses[0];

    return callback(null, selected.address, selected.family);
  });
};

const parseUrl = (url) => {
  const parsedUrl = new URL(url);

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
};

module.exports = async (url, options = {}) => {
  const parsedUrl = parseUrl(url);

  const dispatcher = new Agent({
    connect: {
      lookup: secureLookup,
    },
  });

  try {
    const response = await fetch(parsedUrl, {
      ...options,
      dispatcher,
      redirect: "manual",
    });

    try {
      await response.body?.cancel();
    } catch {}

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
    };
  } finally {
    await dispatcher.close();
  }
};
