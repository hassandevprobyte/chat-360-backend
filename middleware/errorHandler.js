const mongoose = require("mongoose");
const Boom = require("@hapi/boom");
const jwt = require("jsonwebtoken");
const multer = require("multer");

// Config
const { env } = require("../config");

// Helpers
const getErrorMessage = (err, fallback = "Internal server error") => {
  return err?.message || fallback;
};

// Joi validation error
const handleJoiError = (err) => ({
  statusCode: 400,
  message: err.details?.[0]?.message || "Invalid request payload",
});

// Boom error
const handleBoomError = (err) => ({
  statusCode: err.output.statusCode,
  message: err.output.payload.message,
});

// Mongoose validation error
const handleMongooseValidationError = (err) => ({
  statusCode: 400,
  message: Object.values(err.errors)
    .map((error) => error.message)
    .join(", "),
});

// Mongoose cast error (invalid ObjectId, dates, etc.)
const handleMongooseCastError = (err) => ({
  statusCode: 400,
  message: `Invalid ${err.path}: ${err.value}`,
});

// MongoDB duplicate key error
const handleMongoDuplicateError = (err) => {
  const field = Object.keys(err.keyValue || {})[0];

  return {
    statusCode: 409,
    message: field ? `${field} already exists` : "Duplicate record already exists",
  };
};

// MongoDB generic errors
const handleMongoError = (err) => ({
  statusCode: 500,
  message: "Database operation failed",
});

// JWT errors
const handleJWTError = (err) => ({
  statusCode: 401,
  message: "Invalid or expired authentication token",
});

// Multer errors
const handleMulterError = (err) => {
  const messages = {
    LIMIT_FILE_SIZE: "File size exceeds the allowed limit",
    LIMIT_FILE_COUNT: "Too many files uploaded",
    LIMIT_UNEXPECTED_FILE: "Unexpected file field",
    LIMIT_PART_COUNT: "Too many multipart fields",
    LIMIT_FIELD_COUNT: "Too many form fields",
    LIMIT_FIELD_KEY: "Field name is too long",
    LIMIT_FIELD_VALUE: "Field value is too long",
  };

  return {
    statusCode: 400,
    message: messages[err.code] || "File upload failed",
  };
};

// Default error
const handleDefaultError = (err) => ({
  statusCode: Number(err.statusCode) || 500,
  message: getErrorMessage(err),
  ...(env.NODE_ENV === "development" && { stack: err.stack }),
});

// Main error handler
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let metaData;

  if (err.isJoi) {
    metaData = handleJoiError(err);
  } else if (err.isBoom) {
    metaData = handleBoomError(err);
  } else if (err instanceof mongoose.Error.ValidationError) {
    metaData = handleMongooseValidationError(err);
  } else if (err instanceof mongoose.Error.CastError) {
    metaData = handleMongooseCastError(err);
  } else if (err.code === 11000) {
    metaData = handleMongoDuplicateError(err);
  } else if (err instanceof multer.MulterError) {
    metaData = handleMulterError(err);
  } else if (err instanceof jwt.TokenExpiredError || err instanceof jwt.JsonWebTokenError || err instanceof jwt.NotBeforeError) {
    metaData = handleJWTError(err);
  } else if (err.name === "MongoServerError" || err.name === "MongoNetworkError") {
    metaData = handleMongoError(err);
  } else {
    metaData = handleDefaultError(err);
  }

  const statusCode = metaData.statusCode || 500;

  res.message = metaData.message;

  res.status(statusCode).json({
    success: false,
    ...metaData,
    ...(env.NODE_ENV !== "production" && {
      name: err.name,
    }),
  });
};

module.exports = {
  errorHandler,
};
