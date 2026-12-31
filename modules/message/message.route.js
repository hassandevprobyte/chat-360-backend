const express = require("express");
const router = express.Router();

// Controllers
const messageController = require("./message.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const { uploadIpLimiter, uploadUserLimiter, } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/message`,
  uploadType: "fields",
  field: [{ name: "attachments", maxCount: 10 }],
});

router.route("/").get(messageController.getMessagesWithPagination).post(uploadIpLimiter, uploadUserLimiter, upload, messageController.createMessage);
router.route("/all").get(messageController.getAllMessages);
router.route("/:id").get(messageController.getMessageById).patch(uploadIpLimiter, uploadUserLimiter, upload, messageController.updateMessage).delete(messageController.deleteMessage);

module.exports = router;
