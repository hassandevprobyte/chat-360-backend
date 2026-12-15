(() => {
  "use strict";

  // Configuration
  const SCRIPT_ATTRIBUTE = "data-widget";
  const CONTAINER_ATTRIBUTE = "data-chat360-widget";

  const API_ORIGIN = "https://rv10n5m4-8006.inc1.devtunnels.ms";
  const WIDGET_ORIGIN = "https://2w5fh366-4176.inc1.devtunnels.ms";

  const BOOTSTRAP_ENDPOINT = "/api/v1/public/widgets";
  const IFRAME_PATH = "/embed";

  const DEFAULT_SIZE = { width: 80, height: 80 };
  const OPEN_SIZE = { width: 420, height: 650 };

  const MAX_SIZE = { width: 600, height: 900 };

  // Identify installation script
  const script = document.currentScript;

  if (!script) {
    console.error("[Chat360] Unable to identify widget script.");
    return;
  }

  const publicKey = script.getAttribute(SCRIPT_ATTRIBUTE);

  if (!publicKey) {
    console.error("[Chat360] Missing widget public key.");
    return;
  }

  if (script.dataset.initialized === "true") return;

  const existingWidget = Array.from(document.querySelectorAll(`[${CONTAINER_ATTRIBUTE}]`)).some((element) => element.getAttribute(CONTAINER_ATTRIBUTE) === publicKey);

  if (existingWidget) return;

  script.dataset.initialized = "true";

  // Customer website origin
  const websiteOrigin = window.location.origin;

  // Internal state
  let container = null;
  let iframe = null;
  let embedToken = null;
  let initialized = false;
  let destroyed = false;

  // Helpers
  const logError = (message, error) => {
    console.error(`[Chat360] ${message}`, error || "");
  };

  const sendToIframe = (type, payload = {}) => {
    if (!iframe?.contentWindow || destroyed) return;

    iframe.contentWindow.postMessage(
      {
        source: "chat360",
        type,
        payload,
      },
      WIDGET_ORIGIN,
    );
  };

  const setIframeSize = (width, height) => {
    if (!iframe) return;

    width = Number(width);
    height = Number(height);

    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return;
    }

    const finalWidth = Math.min(Math.round(width), window.innerWidth, MAX_SIZE.width);

    const finalHeight = Math.min(Math.round(height), window.innerHeight, MAX_SIZE.height);

    iframe.style.width = `${finalWidth}px`;
    iframe.style.height = `${finalHeight}px`;
  };

  // 1. Bootstrap API
  const bootstrap = async () => {
    const url = `${API_ORIGIN}${BOOTSTRAP_ENDPOINT}/` + `${encodeURIComponent(publicKey)}`;

    const response = await fetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      headers: {
        Accept: "application/json",
      },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || "Widget bootstrap failed.");
    }

    const token = result?.data?.embedToken;

    if (!token) {
      throw new Error("Embed token is missing.");
    }

    return token;
  };

  // 2. Create iframe
  const createIframe = () => {
    container = document.createElement("div");

    container.setAttribute(CONTAINER_ATTRIBUTE, publicKey);

    Object.assign(container.style, {
      position: "fixed",
      right: "0",
      bottom: "0",
      width: "0",
      height: "0",
      zIndex: "2147483647",
      overflow: "visible",
    });

    iframe = document.createElement("iframe");

    iframe.src = `${WIDGET_ORIGIN}${IFRAME_PATH}/` + encodeURIComponent(publicKey);

    iframe.title = "Chat360 Support Widget";
    iframe.allow = "clipboard-write";
    iframe.referrerPolicy = "strict-origin";

    Object.assign(iframe.style, {
      position: "absolute",
      right: "0",
      bottom: "0",
      width: `${DEFAULT_SIZE.width}px`,
      height: `${DEFAULT_SIZE.height}px`,
      maxWidth: "100vw",
      maxHeight: "100dvh",
      border: "0",
      background: "transparent",
      display: "block",
    });

    container.appendChild(iframe);

    (document.body || document.documentElement).appendChild(container);
  };

  // 3. Handle iframe messages
  const handleMessage = (event) => {
    if (event.origin !== WIDGET_ORIGIN) return;

    if (event.source !== iframe?.contentWindow) return;

    const message = event.data;

    if (!message || typeof message !== "object" || message.source !== "chat360" || typeof message.type !== "string") {
      return;
    }

    switch (message.type) {
      case "WIDGET_READY": {
        if (initialized) return;

        initialized = true;

        // Pass token securely to the React application.
        sendToIframe("WIDGET_INIT", {
          embedToken,
        });

        break;
      }

      case "WIDGET_RESIZE": {
        const { width, height } = message.payload || {};

        setIframeSize(width, height);

        break;
      }

      case "WIDGET_OPENED": {
        const { width, height } = message.payload || {};

        setIframeSize(width || OPEN_SIZE.width, height || OPEN_SIZE.height);

        break;
      }

      case "WIDGET_CLOSED": {
        setIframeSize(DEFAULT_SIZE.width, DEFAULT_SIZE.height);

        break;
      }

      // Optional requests from the iframe to its parent.
      case "WIDGET_REQUEST_OPEN": {
        setIframeSize(OPEN_SIZE.width, OPEN_SIZE.height);

        break;
      }

      case "WIDGET_REQUEST_CLOSE": {
        setIframeSize(DEFAULT_SIZE.width, DEFAULT_SIZE.height);

        break;
      }

      default:
        break;
    }
  };

  // 4. Cleanup
  const destroy = () => {
    if (destroyed) return;

    destroyed = true;

    window.removeEventListener("message", handleMessage);

    container?.remove();

    script.dataset.initialized = "false";
  };

  // 5. Initialize
  const initialize = async () => {
    try {
      // Get permission from backend.
      embedToken = await bootstrap();

      if (destroyed) return;

      // Register listener before creating iframe.
      window.addEventListener("message", handleMessage);

      // Create and append iframe.
      createIframe();
    } catch (error) {
      logError("Unable to initialize widget.", error);
      destroy();
    }
  };

  // Start after document body is available.
  if (document.body) {
    initialize();
  } else {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  }

  // Expose cleanup on this script element.
  script.__chat360Destroy = destroy;
})();
