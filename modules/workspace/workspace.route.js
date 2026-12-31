const express = require("express");
const router = express.Router();

// Controllers
const workspaceController = require("./workspace.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const { uploadIpLimiter, uploadUserLimiter } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/workspace`,
  uploadType: "fields",
  field: [{ name: "avatar", maxCount: 1 }],
});

router.route("/").get(workspaceController.getWorkspaceById).patch(uploadIpLimiter, uploadUserLimiter, upload, workspaceController.updateWorkspace);

module.exports = router;
