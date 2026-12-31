const asyncHandler = require("express-async-handler");

// Services
const authService = require("./auth.service");

// Configs
const { env } = require("../../config");

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

// @desc    Register user
// @route   POST /api/v1/auth/signup
// @access  Public
exports.signup = asyncHandler(async (req, res) => {
  const payload = {
    invitation: req.query.invitation,
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
  };

  const { accessToken, refreshToken, user } = await authService.signup(payload);

  res.cookie("accessToken", accessToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.cookie("refreshToken", refreshToken, {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.status(201).json(user);
});

// @desc    Verify email
// @route   POST /api/v1/auth/verifyEmail
// @access  Public
exports.verifyEmail = asyncHandler(async (req, res) => {
  const payload = {
    id: req.context?.user?._id,
    otp: req.body.otp,
  };

  const data = await authService.verifyEmail(payload);

  res.status(200).json(data);
});

// @desc    Resend otp
// @route   POST /api/v1/auth/resendVerification
// @access  Public
exports.resendVerification = asyncHandler(async (req, res) => {
  const payload = {
    id: req.context?.user?._id,
  };

  const data = await authService.resendVerification(payload);

  res.status(200).json(data);
});

// @desc    Authenticate user
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = asyncHandler(async (req, res) => {
  const payload = {
    invitation: req.query.invitation,
    email: req.body.email,
    password: req.body.password,
  };

  const { accessToken, refreshToken, user } = await authService.login(payload);

  res.cookie("accessToken", accessToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.cookie("refreshToken", refreshToken, {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json(user);
});

// @desc    Refresh auth token
// @route   GET /api/v1/auth/refresh
// @access  Public
exports.refresh = asyncHandler(async (req, res) => {
  const { accessToken } = await authService.refresh(req.cookies?.refreshToken);

  res.cookie("accessToken", accessToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json({ message: "Token refreshed successfully" });
});

// @desc    Logout user
// @route   POST /api/v1/auth/logout
// @access  Public
exports.logout = asyncHandler(async (req, res) => {
  if (!req.cookies?.refreshToken || !req.cookies?.accessToken) return res.sendStatus(204);

  res.clearCookie("accessToken", {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.clearCookie("refreshToken", {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.status(200).json({ message: "Logged out successfully" });
});

// @desc    Change user password
// @route   PATCH /api/v1/auth/changePassword
// @access  Private
exports.changePassword = asyncHandler(async (req, res) => {
  const payload = { id: req.context?.user?._id, oldPassword: req.body.oldPassword, newPassword: req.body.newPassword };

  const user = await authService.changePassword(payload);

  res.status(200).json(user);
});

// @desc    Register user
// @route   POST /api/v1/auth/forgot-password
// @access  Public
exports.forgotPassword = asyncHandler(async (req, res) => {
  const payload = {
    email: req.body.email,
  };

  const data = await authService.forgotPassword(payload);

  res.status(200).json(data);
});

// @desc    Register user
// @route   POST /api/v1/auth/reset-password
// @access  Public
exports.resetPassword = asyncHandler(async (req, res) => {
  const payload = {
    token: req.query.token,
    newPassword: req.body.newPassword,
    confirmPassword: req.body.confirmPassword,
  };

  const data = await authService.resetPassword(payload);

  res.status(200).json(data);
});
