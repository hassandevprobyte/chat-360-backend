const express = require("express");
const router = express.Router();

// Controllers
const attachmentController = require("../attachment/attachment.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const { uploadIpLimiter, uploadUserLimiter } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: (req) => `${env.UPLOAD.DIRECTORY}/${req.params.resource}/${req.params.resourceId}`,
  uploadType: "array",
  field: "files",
});

router
  .route("/resource/:resource/:resourceId")
  .all(attachmentController.authorizeResource)
  .get(attachmentController.getAttachmentsByResource)
  .post(uploadIpLimiter, uploadUserLimiter, upload, attachmentController.addAttachmentsByResource);
router.route("/:id").all(attachmentController.authorizeAttachment).get(attachmentController.getAttachmentById).delete(attachmentController.deleteAttachment);

module.exports = router;
