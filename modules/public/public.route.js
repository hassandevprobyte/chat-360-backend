const express = require("express");
const router = express.Router();

// Controllers
const publicController = require("./public.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const visitorAuth = require("../../middleware/visitorAuth");
const { publicLimiter, uploadLimiter, visitorMessageLimiter } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

// Constants
const { MIME_TYPES } = require("../../common/constants");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/public`,
  uploadType: "fields",
  field: [{ name: "attachments", maxCount: 1 }],
  allowedMimeTypes: [...MIME_TYPES.IMAGES, ...MIME_TYPES.DOCUMENTS],
});

// Only runs for messages that carry a file, so plain messages keep their own limit
const uploadAttachment = [publicController.authorizeUpload, uploadLimiter, upload].map((middleware) => (req, res, next) => (req.is("multipart/form-data") ? middleware(req, res, next) : next()));

router.use(publicLimiter);

router.route("/widgets/:publicKey").get(publicController.getWidgetConfig).post(publicController.createVisitor);

router.use(visitorAuth);

router.route("/visitors/identify").patch(publicController.identifyVisitor);
router.route("/visitors/track").patch(publicController.trackVisitor);
router.route("/visitors/offline").patch(publicController.offlineVisitor);

router.route("/conversations/").post(publicController.startConversation);
router.route("/conversations/:id").get(publicController.getConversation);
router.route("/conversations/:id/messages").get(publicController.getMessages);
router.route("/conversations/:id/send").post(visitorMessageLimiter, uploadAttachment, publicController.sendMessage);
router.route("/conversations/:id/read").patch(publicController.readConversation);
router.route("/conversations/:id/close").patch(publicController.closeConversation);

module.exports = router;
