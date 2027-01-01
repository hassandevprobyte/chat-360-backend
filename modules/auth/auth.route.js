const express = require("express");
const router = express.Router();

// Controllers
const authController = require("./auth.controller");

// Middlewares
const protect = require("../../middleware/authMiddleware");
const { authIpLimiter, authAccountLimiter, authEmailLimiter, authRefreshLimiter } = require("../../middleware/rateLimiter");

router.post("/signup", authIpLimiter, authAccountLimiter, authEmailLimiter, authController.signup);
router.post("/login", authIpLimiter, authAccountLimiter, authEmailLimiter, authController.login);
router.get("/refresh", authRefreshLimiter, authController.refresh);
router.post("/logout", authController.logout);

router.post("/forgot-password", authIpLimiter, authAccountLimiter, authEmailLimiter, authController.forgotPassword);
router.patch("/reset-password", authIpLimiter, authController.resetPassword);

router.post("/verify-email", protect, authIpLimiter, authController.verifyEmail);
router.post("/resend-verification", protect, authIpLimiter, authController.resendVerification);
router.patch("/change-password", protect, authIpLimiter, authController.changePassword);

module.exports = router;
