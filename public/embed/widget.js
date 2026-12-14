(() => {
  "use strict";

  const SCRIPT_ATTRIBUTE = "data-widget";
  const CONTAINER_ATTRIBUTE = "data-chat360-widget";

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

  // Prevent duplicate initialization for the same script.
  if (script.dataset.initialized === "true") return;

  script.dataset.initialized = "true";

  const widgetOrigin = new URL(script.src).origin;

  // Prevent duplicate widget containers.
  const existingWidget = document.querySelector(`[${CONTAINER_ATTRIBUTE}="${publicKey}"]`);

  if (existingWidget) return;

  const container = document.createElement("div");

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

  const iframe = document.createElement("iframe");

  iframe.src = `${widgetOrigin}/embed/${encodeURIComponent(publicKey)}`;
  iframe.title = "Chat360 Support Widget";
  iframe.allow = "clipboard-write";
  iframe.loading = "lazy";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";

  Object.assign(iframe.style, {
    position: "absolute",
    right: "0",
    bottom: "0",
    width: "420px",
    height: "650px",
    maxWidth: "100vw",
    maxHeight: "100dvh",
    border: "0",
    background: "transparent",
    overflow: "hidden",
    display: "block",
  });

  iframe.setAttribute("allowtransparency", "true");

  container.appendChild(iframe);

  const initializeWidget = () => {
    if (!document.body) return;
    document.body.appendChild(container);
  };

  if (document.body) {
    initializeWidget();
  } else {
    document.addEventListener("DOMContentLoaded", initializeWidget, {
      once: true,
    });
  }

  // Listen for resize messages from the widget iframe.
  window.addEventListener("message", (event) => {
    if (event.origin !== widgetOrigin) return;
    if (event.source !== iframe.contentWindow) return;

    const message = event.data;

    if (!message || message.source !== "chat360") return;

    if (message.type === "WIDGET_RESIZE") {
      const width = Number(message.payload?.width);
      const height = Number(message.payload?.height);

      if (!Number.isFinite(width) || !Number.isFinite(height)) return;

      iframe.style.width = `${Math.min(Math.max(width, 0), window.innerWidth)}px`;
      iframe.style.height = `${Math.min(Math.max(height, 0), window.innerHeight)}px`;
    }
  });
})();

// (() => {
//   const script = document.currentScript;

//   if (!script) return;

//   const publicKey = script.dataset.widget;

//   if (!publicKey) {
//     console.error("[Chat360] Missing widget public key.");
//     return;
//   }

//   // Use the origin hosting widget.js.
//   const widgetOrigin = new URL(script.src).origin;

//   const iframe = document.createElement("iframe");

//   iframe.src = `${widgetOrigin}/embed/${encodeURIComponent(publicKey)}`;
//   iframe.title = "Chat360 Support Widget";
//   iframe.id = "chat360-widget";
//   iframe.allow = "clipboard-write";
//   iframe.loading = "lazy";

//   Object.assign(iframe.style, {
//     position: "fixed",
//     bottom: "0",
//     right: "0",
//     width: "420px",
//     height: "650px",
//     border: "0",
//     zIndex: "2147483647",
//     background: "transparent",
//     overflow: "hidden",
//   });

//   iframe.setAttribute("allowtransparency", "true");

//   document.body.appendChild(iframe);
// })();
