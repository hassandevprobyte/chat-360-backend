const express = require("express");
const router = express.Router();

// Controllers
const widgetController = require("./widget.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const { uploadIpLimiter, uploadUserLimiter } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/widget`,
  uploadType: "fields",
  field: [{ name: "headerLogo", maxCount: 1 }, { name: "headerAvatar", maxCount: 1 }, , { name: "brandLogo", maxCount: 1 }],
});

router.route("/").get(widgetController.getWidgetsWithPagination).post(uploadIpLimiter, uploadUserLimiter, upload, widgetController.createWidget);
router.route("/all").get(widgetController.getAllWidgets);
router.route("/:id").get(widgetController.getWidgetById).patch(uploadIpLimiter, uploadUserLimiter, upload, widgetController.updateWidget).delete(widgetController.deleteWidget);

module.exports = router;
