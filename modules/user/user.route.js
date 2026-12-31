const express = require("express");
const router = express.Router();

// Controllers
const userController = require("./user.controller");

// Middlewares
const uploadMiddleware = require("../../middleware/uploadMiddleware");
const { uploadIpLimiter, uploadUserLimiter } = require("../../middleware/rateLimiter");

// Environment Variables
const env = require("../../config/env");

const upload = uploadMiddleware({
  destination: `${env.UPLOAD.DIRECTORY}/user`,
  uploadType: "fields",
  field: [{ name: "avatar", maxCount: 1 }],
});

router.route("/").get(userController.getUsersWithPagination).post(uploadIpLimiter, uploadUserLimiter, upload, userController.createUser);
router.route("/all").get(userController.getAllUsers);
router.route("/:id").get(userController.getUserById).patch(uploadIpLimiter, uploadUserLimiter, upload, userController.updateUser).delete(userController.deleteUser);

module.exports = router;
