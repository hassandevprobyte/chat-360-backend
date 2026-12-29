const bcrypt = require("bcrypt");

// Services
const userService = require("../user/user.service");
const otpService = require("../../services/otp/otp.service");
const workspaceService = require("../workspace/workspace.service");
const invitationService = require("../invitation/invitation.service");
const emailService = require("../../services/email/email.service");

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
const { PLATFORM_ROLES, TYPES } = require("../../common/constants");
const authHelpers = require("../../common/helpers/authHelper");

// A failed email must not block signup or login: the code can be sent again
const sendVerificationCode = async (user) => {
  if (env.REDIS.DISABLED) {
    return;
  }

  try {
    const otp = await otpService.createOtp({ key: `${user._id}:otp` });

    await emailService.sendVerificationEmail({ email: user.email, name: user.name, otp, expiresIn: env.OTP.EXPIRY_MINUTES });
  } catch (error) {
    console.error("Verification email could not be sent:", error.message);
  }
};

exports.signup = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.signup);

  await userValidation.throwErrorIfUserEmailExists(validatedPayload.email);

  const userPayload = {
    name: validatedPayload.name,
    email: validatedPayload.email,
    password: validatedPayload.password,
    role: PLATFORM_ROLES.USER,
  };
  const user = await userService.createUser(userPayload);

  await workspaceService.createWorkspace({ createdBy: user._id });

  await sendVerificationCode(user);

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
    type: TYPES.JWT_TOKEN.ACCESS,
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

  const user = await userRepository.updateUserById(validatedPayload.id, { isEmailVerified: true, emailVerifiedAt: new Date() });

  return userHelpers.transformUser(user);
};

exports.resendVerification = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.resendVerification);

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

  const user = await authValidation.throwErrorIfUserEmailDoesNotExist(validatedPayload.email);
  await authValidation.throwErrorIfPasswordIncorrect(validatedPayload.password, user?.password);
  authValidation.throwErrorIfUserIsInactive(user);

  if (!user.isEmailVerified) {
    await sendVerificationCode(user);
  }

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
    type: TYPES.JWT_TOKEN.ACCESS,
  });

  return { user: userData, accessToken, refreshToken };
};

exports.refresh = async (refreshToken) => {
  const token = authValidation.throwErrorIfRefreshTokenDoesNotExist(refreshToken);

  const decoded = authHelpers.verifyToken({
    token,
    secret: env.JWT.REFRESH_TOKEN_SECRET,
    audience: TYPES.JWT_AUDIENCE.DASHBOARD,
    type: TYPES.JWT_TOKEN.ACCESS,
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

  const userPassword = await userRepository.getUserPasswordById(validatedPayload.id);

  await authValidation.throwErrorIfPasswordIncorrect(validatedPayload.oldPassword, userPassword);

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(validatedPayload.newPassword, salt);

  const updatePayload = { password: hashedPassword };

  return userRepository.updateUserById(validatedPayload.id, updatePayload);
};

exports.forgotPassword = async (payload) => {};

exports.resetPasseord = async (payload) => {};
