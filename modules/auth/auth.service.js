const bcrypt = require("bcrypt");

// Services
const userService = require("../user/user.service");
const otpService = require("../../services/otp/otp.service");
const workspaceService = require("../workspace/workspace.service");
const invitationService = require("../invitation/invitation.service");
const emailService = require("../../services/email/email.service");
const tokenService = require("../../services/token/token.service");

// Repositories
const userRepository = require("../user/user.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./auth.schema");
const authValidation = require("./auth.validation");
const userValidation = require("../user/user.validation");

// Environment Variables
const env = require("../../config/env");

// Heplers
const userHelpers = require("../user/user.helper");

// Commons
const { PLATFORM_ROLES, STATUSES, TYPES } = require("../../common/constants");
const authHelpers = require("../../common/helpers/authHelper");

exports.signup = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.signup);

  if (env.REDIS.DISABLED) {
    return true;
  }

  await userValidation.throwErrorIfUserEmailExists(validatedPayload.email);

  const userPayload = {
    name: validatedPayload.name,
    email: validatedPayload.email,
    password: validatedPayload.password,
    role: PLATFORM_ROLES.USER,
  };
  const user = await userService.createUser(userPayload);

  await workspaceService.createWorkspace({ createdBy: user._id });

  const otp = await otpService.createOtp({ key: `${user._id}:otp` });

  await emailService.sendVerificationEmail({ email: user.email, name: user.name, otp, expiresIn: env.OTP.EXPIRY_MINUTES });

  const userData = userHelpers.transformUser(user);

  if (userData?.role !== PLATFORM_ROLES.SUPER_ADMIN) {
    if (validatedPayload.invitation) {
      try {
        await invitationService.acceptInvitation({
          token: validatedPayload.invitation,
          user: userData?.id,
        });
      } catch (error) {
        console.log("Invitation acceptance failed:", error.message);
      }
    }

    userData.workspaces = await userHelpers.getUserWorkspaces(userData?.id);
  }

  // Tokens
  const accessToken = authHelpers.signToken({
    payload: { id: userData?.id },
    secret: env.JWT.ACCESS_TOKEN_SECRET,
    expiresIn: env.JWT.ACCESS_TOKEN_EXPIRES_IN,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    subject: String(userData?.id),
    type: TYPES.JWT_TOKEN.ACCESS,
  });

  const refreshToken = authHelpers.signToken({
    payload: { id: userData?.id },
    secret: env.JWT.REFRESH_TOKEN_SECRET,
    expiresIn: env.JWT.REFRESH_TOKEN_EXPIRES_IN,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    subject: String(userData?.id),
    type: TYPES.JWT_TOKEN.REFRESH,
  });

  return { user: userData, accessToken, refreshToken };
};

exports.verifyEmail = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.verifyEmail);

  if (env.REDIS.DISABLED) {
    return true;
  }

  await authValidation.throwErrorIfUserEmailIsVerified(validatedPayload.id);

  const otpPayload = {
    key: `${validatedPayload.id}:otp`,
    otp: validatedPayload.otp,
  };

  await otpService.verifyOtp(otpPayload);

  const user = await userService.updateUser({ id: validatedPayload.id, isEmailVerified: true });

  await emailService.sendWelcomeEmail(user);

  if (user.role !== PLATFORM_ROLES.SUPER_ADMIN) {
    user.workspaces = await userHelpers.getUserWorkspaces(user?._id);
  }

  return user;
};

exports.resendVerification = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.resendVerification);

  if (env.REDIS.DISABLED) {
    return true;
  }

  const user = await userValidation.throwErrorIfUserDoesNotExist(validatedPayload.id);

  await authValidation.throwErrorIfUserEmailIsVerified(validatedPayload.id);

  const otp = await otpService.resendOtp({ key: `${user._id}:otp` });

  await emailService.sendVerificationEmail({ email: user.email, name: user.name, otp, expiresIn: env.OTP.EXPIRY_MINUTES });

  return {
    success: true,
    message: "Otp sent successfully",
  };
};

exports.login = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.login);

  if (env.REDIS.DISABLED) {
    return true;
  }

  const user = await authValidation.throwErrorIfUserEmailDoesNotExist(validatedPayload.email);
  await authValidation.throwErrorIfPasswordIncorrect(validatedPayload.password, user?.password);
  authValidation.throwErrorIfUserIsInactive(user);

  const userData = userHelpers.transformUser(user);

  if (userData.role !== PLATFORM_ROLES.SUPER_ADMIN) {
    if (validatedPayload.invitation) {
      try {
        await invitationService.acceptInvitation({
          token: validatedPayload.invitation,
          user: userData?.id,
        });
      } catch (error) {
        console.warn("Invitation acceptance failed:", error.message);
      }
    }

    userData.workspaces = await userHelpers.getUserWorkspaces(userData?.id);
  }

  // Tokens
  const accessToken = authHelpers.signToken({
    payload: { id: userData?.id },
    secret: env.JWT.ACCESS_TOKEN_SECRET,
    expiresIn: env.JWT.ACCESS_TOKEN_EXPIRES_IN,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    subject: String(userData?.id),
    type: TYPES.JWT_TOKEN.ACCESS,
  });

  const refreshToken = authHelpers.signToken({
    payload: { id: userData?.id },
    secret: env.JWT.REFRESH_TOKEN_SECRET,
    expiresIn: env.JWT.REFRESH_TOKEN_EXPIRES_IN,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    subject: String(userData?.id),
    type: TYPES.JWT_TOKEN.REFRESH,
  });

  return { user: userData, accessToken, refreshToken };
};

exports.refresh = async (refreshToken) => {
  const token = authValidation.throwErrorIfRefreshTokenDoesNotExist(refreshToken);

  const decoded = authHelpers.verifyToken({
    token,
    secret: env.JWT.REFRESH_TOKEN_SECRET,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    type: TYPES.JWT_TOKEN.REFRESH,
  });

  const user = await userValidation.throwErrorIfUserDoesNotExist(decoded.id);

  authValidation.throwErrorIfUserIsInactive(user);

  const accessToken = authHelpers.signToken({
    payload: { id: user?._id },
    secret: env.JWT.ACCESS_TOKEN_SECRET,
    expiresIn: env.JWT.ACCESS_TOKEN_EXPIRES_IN,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    subject: String(user?._id),
    type: TYPES.JWT_TOKEN.ACCESS,
  });

  return { accessToken };
};

exports.changePassword = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.changePassword);

  const currentPassword = await userRepository.getUserPasswordById(validatedPayload.id);

  await authValidation.throwErrorIfPasswordIncorrect(validatedPayload.oldPassword, currentPassword);
  await authValidation.throwErrorIfPasswordsAreSame(validatedPayload.newPassword, currentPassword);

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(validatedPayload.newPassword, salt);

  const updatePayload = { password: hashedPassword };

  return userRepository.updateUserById(validatedPayload.id, updatePayload);
};

exports.forgotPassword = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.forgotPassword);

  const user = await userRepository.getUserByEmail(validatedPayload.email);

  if (user && user?.isActive && user?.status === STATUSES.USER.ACTIVE) {
    const token = await tokenService.createToken({
      type: TYPES.TOKEN.PASSWORD_RESET,
      key: String(user?._id),
      bytes: 32,
      maxAttempts: 1,
      maxResendCount: 0,
      expiresIn: env.TTL.PASSWORD_RESET,
    });

    await emailService.sendPasswordResetEmail({
      email: user?.email,
      name: user?.name,
      token,
    });
  }

  return {
    message: `If an account exists with ${validatedPayload.email}, a password reset link will be sent.`,
  };
};

exports.resetPassword = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.resetPassword);

  authValidation.throwErrorIfPasswordsAreNotSame(validatedPayload.newPassword, validatedPayload.confirmPassword);

  await tokenService.verifyToken({
    type: TYPES.TOKEN.PASSWORD_RESET,
    token: validatedPayload.token,
  });

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(validatedPayload.newPassword, salt);

  await userService.updateUser({
    id: 123,
    password: hashedPassword,
  });

  return {
    message: "Password has been reset successfully. Please log in again.",
  };
};
