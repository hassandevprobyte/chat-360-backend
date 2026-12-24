const dns = require("node:dns");
const net = require("node:net");
const { Agent, fetch } = require("undici");
const ipaddr = require("ipaddr.js");

const REQUEST_TIMEOUT = 10000;

const isPublicIp = (address) => {
  try {
    const parsed = ipaddr.process(address);

    return parsed.range() === "unicast";
  } catch {
    return false;
  }
};

const secureLookup = (hostname, options, callback) => {
  const lookupOptions = typeof options === "object" && options !== null ? options : { family: typeof options === "number" ? options : 0 };

  dns.lookup(
    hostname,
    {
      all: true,
      verbatim: true,
    },
    (error, addresses) => {
      if (error) {
        return callback(error);
      }

      if (!addresses?.length) {
        return callback(new Error("Webhook hostname did not resolve"));
      }

      // Reject the entire hostname if ANY DNS result is non-public.
      if (addresses.some(({ address }) => !isPublicIp(address))) {
        return callback(new Error("Webhook destination contains a non-public IP address"));
      }

      const filteredAddresses = lookupOptions.family ? addresses.filter(({ family }) => family === lookupOptions.family) : addresses;

      if (!filteredAddresses.length) {
        return callback(new Error("No valid IP address found"));
      }

      // Undici may request all DNS records.
      if (lookupOptions.all) {
        return callback(null, filteredAddresses);
      }

      // Return one validated IP address.
      const selected = filteredAddresses[0];

      return callback(null, selected.address, selected.family);
    },
  );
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

  if (!parsedUrl.hostname) {
    throw new Error("Webhook hostname is required");
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error("Webhook URL cannot contain credentials");
  }

  // Restrict webhook destinations to the standard HTTPS port.
  if (parsedUrl.port && parsedUrl.port !== "443") {
    throw new Error("Webhook URL must use port 443");
  }

  const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "");

  if (net.isIP(hostname)) {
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
    const { dispatcher: ignoredDispatcher, redirect: ignoredRedirect, ...requestOptions } = options;

    const response = await fetch(parsedUrl.href, {
      ...requestOptions,
      dispatcher,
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
    try {
      await dispatcher.close();
    } catch {}
  }
};
