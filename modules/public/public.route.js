const express = require("express");
const router = express.Router();

// Controllers
const publicController = require("./public.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/public`,
  uploadType: "fields",
  field: [{ name: "attachments", maxCount: 10 }],
});

router.route("/").post(publicController.createVisitor);

module.exports = router;
