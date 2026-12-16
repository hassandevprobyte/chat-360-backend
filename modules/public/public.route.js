const express = require("express");
const router = express.Router();

// Controllers
const publicController = require("./public.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const visitorAuth = require("../../middleware/visitorAuth");
const { publicLimiter, visitorMessageLimiter } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/public`,
  uploadType: "fields",
  field: [{ name: "attachments", maxCount: 10 }],
});

router.use(publicLimiter);

router.route("/widgets/:publicKey").get(publicController.getWidgetConfig).post(publicController.createVisitor);

router.use(visitorAuth);

router.route("/visitors/identify").patch(publicController.getConversation);
router.route("/visitors/track").patch(publicController.getMessages);
router.route("/visitors/offline").patch(publicController.readConversation);

router.route("/conversations/:id").get(publicController.getConversation);
router.route("/conversations/:id/messages").get(publicController.getMessages).post(visitorMessageLimiter, publicController.sendMessage);
router.route("/conversations/:id/read").patch(publicController.readConversation);
router.route("/conversations/:id/close").patch(publicController.readConversation);

module.exports = router;
