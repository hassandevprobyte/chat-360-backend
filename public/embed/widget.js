(() => {
  ("use strict");

  // Configuration
  const SCRIPT_ATTRIBUTE = "data-widget";
  const CONTAINER_ATTRIBUTE = "data-chat360-widget";

  const API_URL = "https://rv10n5m4-8006.inc1.devtunnels.ms/api/v1";
  const WIDGET_URL = "https://2w5fh366-4176.inc1.devtunnels.ms";

  const WIDGET_INITIALIZATION_ENDPOINT = "/public/widgets";
  const VISITOR_INITIALIZATION_ENDPOINT = "/public/widgets";
  const TRACKING_VISITOR_ENDPOINT = "/public/visitors/track";
  const OFFLINE_VISITOR_ENDPOINT = "/public/visitors/offline";
  const IFRAME_PATH = "/embed";

  const DEFAULT_SIZE = { width: 80, height: 80 };
  const OPEN_SIZE = { width: 420, height: 650 };
  const MAX_SIZE = { width: 600, height: 900 };

  const INITIALIZATION_TIMEOUT = 15000;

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

  // Prevent duplicate initialization
  if (script.dataset.initialized === "true") return;

  const existingWidget = Array.from(document.querySelectorAll(`[${CONTAINER_ATTRIBUTE}]`)).some((element) => element.getAttribute(CONTAINER_ATTRIBUTE) === publicKey);

  if (existingWidget) return;

  script.dataset.initialized = "true";

  // Customer website context
  const websiteOrigin = window.location.origin;

  // Internal state
  let container = null;
  let iframe = null;

  let widgetConfig = null;

  let anonymousId = null;
  let visitorToken = null;
  let visitor = null;
  let activeConversation = null;

  let initialized = false;
  let destroyed = false;

  let initializationTimer = null;
  let removePageTracking = null;

  // Helpers
  const logError = (message, error) => {
    console.error(`[Chat360] ${message}`, error || "");
  };

  const getResponseData = (result) => {
    return result?.data ?? result;
  };

  const sendToIframe = (type, payload = {}) => {
    if (!iframe?.contentWindow || destroyed) return false;

    iframe.contentWindow.postMessage(
      {
        source: "chat360",
        type,
        payload,
      },
      WIDGET_URL,
    );

    return true;
  };

  const setIframeSize = (width, height) => {
    if (!iframe || destroyed) return;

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

  const handlePageHide = () => {
    offlineVisitor();
  };

  const handlePageShow = (event) => {
    if (event.persisted) {
      trackVisitor(window.location.href);
    }
  };

  // Retrieve previously issued anonymous ID
  const getAnonymousId = () => {
    try {
      return localStorage.getItem(`chat360_visitor_${publicKey}`);
    } catch (error) {
      logError("Unable to retrieve visitor ID.", error);
      return null;
    }
  };

  // Persist anonymous ID returned by backend
  const setAnonymousId = (value) => {
    if (typeof value !== "string" || !value.trim()) return;

    try {
      localStorage.setItem(`chat360_visitor_${publicKey}`, value);
      anonymousId = value;
    } catch (error) {
      logError("Unable to save visitor ID.", error);
    }
  };

  // API request helper
  const apiRequest = async (endpoint, options = {}) => {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      mode: "cors",
      credentials: "omit",
      headers: {
        Accept: "application/json",
        ...options.headers,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(result?.message || "Unable to communicate with Chat360.");
    }

    return getResponseData(result);
  };

  // 1. Fetch widget configuration
  const initializeWidget = async () => {
    const endpoint = `${WIDGET_INITIALIZATION_ENDPOINT}/${encodeURIComponent(publicKey)}`;

    const config = await apiRequest(endpoint, {
      method: "GET",
    });

    if (!config || typeof config !== "object") {
      throw new Error("Widget configuration is missing.");
    }

    if (config.isActive === false) {
      throw new Error("This widget is inactive.");
    }

    return config;
  };

  // 2. Initialize visitor
  const initializeVisitor = async () => {
    const payload = {
      currentPage: window.location.href || undefined,
      referrer: document.referrer || undefined,
      language: navigator.language || undefined,
    };

    // Send only a previously issued ID
    if (anonymousId) {
      payload.anonymousId = anonymousId;
    }

    const endpoint = `${VISITOR_INITIALIZATION_ENDPOINT}/${encodeURIComponent(publicKey)}`;

    const result = await apiRequest(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!result || typeof result !== "object") {
      throw new Error("Visitor initialization failed.");
    }

    if (!result.visitorToken || !result.visitor) {
      throw new Error("Visitor authentication data is missing.");
    }

    visitor = result.visitor;
    activeConversation = result.activeConversation;
    visitorToken = result.visitorToken;

    // Persist the ID issued by the backend
    setAnonymousId(visitor.anonymousId);
  };

  // Track visitor activity and current page
  const trackVisitor = async (page = window.location.href) => {
    if (destroyed) {
      return;
    }

    if (!visitorToken) {
      throw new Error("Visitor authentication data is missing.");
    }

    try {
      await apiRequest(TRACKING_VISITOR_ENDPOINT, {
        method: "PATCH",
        body: JSON.stringify({
          currentPage: page,
        }),
        headers: {
          "x-visitor-token": `${visitorToken}`,
        },
      });
    } catch (error) {
      logError("Unable to track visitor.", error);
    }
  };

  // Mark visitor offline when leaving the website
  const offlineVisitor = () => {
    if (!visitorToken) return;

    fetch(`${API_URL}${OFFLINE_VISITOR_ENDPOINT}`, {
      method: "PATCH",
      mode: "cors",
      credentials: "omit",
      keepalive: true,
      body: JSON.stringify({}),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "x-visitor-token": `${visitorToken}`,
      },
    }).catch((error) => {
      logError("Unable to mark visitor offline.", error);
    });
  };

  // Installing page tracking
  const installPageTracking = () => {
    let previousPage = window.location.href;

    const checkPageChange = () => {
      const currentPage = window.location.href;

      if (currentPage === previousPage) return;

      previousPage = currentPage;

      trackVisitor(currentPage);
    };

    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = function (...args) {
      const result = originalPushState.apply(this, args);

      checkPageChange();

      return result;
    };

    history.replaceState = function (...args) {
      const result = originalReplaceState.apply(this, args);

      checkPageChange();

      return result;
    };

    window.addEventListener("popstate", checkPageChange);

    return () => {
      history.pushState = originalPushState;
      history.replaceState = originalReplaceState;

      window.removeEventListener("popstate", checkPageChange);
    };
  };

  // 3. Create iframe
  const createIframe = () => {
    container = document.createElement("div");

    container.setAttribute("id", "chat360");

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

    iframe.src = `${WIDGET_URL}${IFRAME_PATH}/${encodeURIComponent(publicKey)}`;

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

  // 4. Handle iframe messages
  const handleMessage = (event) => {
    if (event.origin !== WIDGET_URL) return;

    if (event.source !== iframe?.contentWindow) return;

    const message = event.data;

    if (!message || typeof message !== "object" || message.source !== "chat360" || typeof message.type !== "string") {
      return;
    }

    switch (message.type) {
      case "WIDGET_READY": {
        if (initialized || !widgetConfig || !visitorToken) return;

        initialized = true;

        clearTimeout(initializationTimer);

        sendToIframe("WIDGET_INIT", {
          publicKey,
          websiteOrigin,
          config: widgetConfig,
          visitor,
          activeConversation,
          visitorToken,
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

      case "WIDGET_REQUEST_OPEN": {
        setIframeSize(OPEN_SIZE.width, OPEN_SIZE.height);

        break;
      }

      case "WIDGET_REQUEST_CLOSE": {
        setIframeSize(DEFAULT_SIZE.width, DEFAULT_SIZE.height);

        break;
      }

      case "WIDGET_ERROR": {
        logError("React widget reported an error.", message.payload);

        break;
      }

      default:
        break;
    }
  };

  // 5. Cleanup
  const destroy = () => {
    if (destroyed) return;

    destroyed = true;

    clearTimeout(initializationTimer);

    window.removeEventListener("pagehide", handlePageHide);

    removePageTracking?.();

    window.removeEventListener("message", handleMessage);

    container?.remove();

    container = null;
    iframe = null;

    widgetConfig = null;
    visitorToken = null;
    visitor = null;
    activeConversation = null;

    script.dataset.initialized = "false";

    delete script.__chat360Destroy;
  };

  // 6. Initialize widget
  const initialize = async () => {
    try {
      if (destroyed) return;

      window.addEventListener("message", handleMessage);

      // Retrieve returning visitor ID
      anonymousId = getAnonymousId();

      // Fetch configuration
      widgetConfig = await initializeWidget();

      if (destroyed) return;

      // Initialize visitor and obtain authentication token
      await initializeVisitor();

      if (destroyed) return;

      window.addEventListener("pagehide", handlePageHide);
      window.addEventListener("pageshow", handlePageShow);

      removePageTracking = installPageTracking();

      // Create iframe only after initialization succeeds
      createIframe();

      // Wait for React application to become ready
      initializationTimer = setTimeout(() => {
        if (!initialized) {
          logError("Widget initialization timed out.");
          destroy();
        }
      }, INITIALIZATION_TIMEOUT);
    } catch (error) {
      logError("Unable to initialize widget.", error);
      destroy();
    }
  };

  // 7. Start after document body is available
  if (document.body) {
    initialize();
  } else {
    document.addEventListener("DOMContentLoaded", initialize, {
      once: true,
    });
  }

  // 8. Expose cleanup
  script.__chat360Destroy = destroy;
})();
