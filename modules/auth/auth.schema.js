const Joi = require("../../config/joi");

// Environment Variables
const { env } = require("../../config");

exports.signup = Joi.object({
  invitation: Joi.string().trim().optional(),
  name: Joi.string().trim().min(2).max(255).required(),
  email: Joi.string().email().lowercase().trim().min(2).max(255).required(),
  password: Joi.string().min(8).max(72).required(),
}).unknown(false);

exports.verifyEmail = Joi.object({
  id: Joi.objectId().required(),
  otp: Joi.string().length(env.OTP.LENGTH).trim(),
}).unknown(false);

exports.resendVerification = Joi.object({
  id: Joi.objectId().required(),
}).unknown(false);

exports.login = Joi.object({
  invitation: Joi.string().trim().optional(),
  email: Joi.string().email().lowercase().trim().min(2).max(255).required(),
  password: Joi.string().min(8).max(72).required(),
}).unknown(false);

exports.changePassword = Joi.object({
  id: Joi.objectId().required(),
  oldPassword: Joi.string().trim().required(),
  newPassword: Joi.string().trim().required(),
}).unknown(false);

exports.forgotPassword = Joi.object({
  email: Joi.string().email().lowercase().trim().min(2).max(255).required(),
}).unknown(false);

exports.resetPassword = Joi.object({
  token: Joi.string().trim().required(),
  newPassword: Joi.string().min(8).max(72).required(),
  confirmPassword: Joi.string().valid(Joi.ref("newPassword")).required().messages({
    "any.only": "Passwords do not match",
  }),
}).unknown(false);
