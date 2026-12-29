const mongoose = require("mongoose");
const express = require("express");
const path = require("path");
const helmet = require("helmet");
const cors = require("cors");
const mongoSanitize = require("express-mongo-sanitize");
const cookieParser = require("cookie-parser");
const compression = require("compression");

// Environment Variables
const env = require("./config/env");

// Config
const { corsOptions } = require("./config/cors");

// Middleware
const { errorHandler } = require("./middleware/errorHandler");
const healthCheck = require("./middleware/healthCheck");
const pagination = require("./middleware/pagination");
const requestLogger = require("./middleware/requestLogger");

// Routes
const routes = require("./modules");
const publicRoutes = require("./modules/public/public.route");

const createApp = () => {
  const app = express();

  // Application settings
  if (env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }

  // Security
  // blob: previews of picked files, google/gstatic: website icons in the dashboard
  app.use(helmet({ contentSecurityPolicy: { directives: { imgSrc: ["'self'", "data:", "blob:", "https://www.google.com", "https://*.gstatic.com"] } } }));
  const publicCors = cors({
    origin: true,
    credentials: false,
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Visitor-Token", "X-Request-Id"],
    maxAge: 600,
  });

  const privateCors = cors(corsOptions);

  app.use((req, res, next) => {
    const isPublicApi = req.path.startsWith("/api/v1/public/");

    if (isPublicApi) {
      return publicCors(req, res, next);
    }

    return privateCors(req, res, next);
  });

  // Request processing
  app.use(compression());
  app.use(express.json({ limit: env.BODY.LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: env.BODY.LIMIT }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  // Logging
  app.use(requestLogger);

  // Static files
  app.use("/public", (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  });

  app.use("/public", express.static(path.join(__dirname, "public")));
  app.get("/health", healthCheck);

  // The dashboard build is copied into ./static
  app.use(express.static(path.join(__dirname, "static")));

  // API routes
  app.use("/api/v1", pagination);
  app.use("/api/v1/public", publicRoutes);
  app.use("/api/v1", routes);

  // Dashboard pages: any other address gets index.html
  app.get(/^\/(?!api\/|public\/)/, (req, res, next) => {
    res.sendFile(path.join(__dirname, "static/index.html"), (error) => error && next());
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: "Route not found",
    });
  });

  // Global error handler
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
