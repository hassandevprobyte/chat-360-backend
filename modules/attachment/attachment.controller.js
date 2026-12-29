const asyncHandler = require("express-async-handler");

// Services
const attachmentService = require("./attachment.service");

// Validations
const attachmentValidation = require("./attachment.validation");

// Runs before the upload so nothing is written for a resource of another workspace
exports.authorizeResource = asyncHandler(async (req, res, next) => {
  await attachmentValidation.throwErrorIfResourceDoesNotExistInContextOfWorkspace(req.params.resource, req.params.resourceId, req.context?.workspace?._id);

  next();
});

exports.authorizeAttachment = asyncHandler(async (req, res, next) => {
  const attachment = await attachmentService.getAttachmentById(req.params.id);
  await attachmentValidation.throwErrorIfResourceDoesNotExistInContextOfWorkspace(attachment.resource, attachment.resourceId, req.context?.workspace?._id);

  next();
});

// @desc    Get attachment by id
// @route   GET /api/v1/attachments/:id
// @access  Private
exports.getAttachmentById = asyncHandler(async (req, res) => {
  const data = await attachmentService.getAttachmentById(req.params.id);

  res.status(200).json(data);
});

// @desc    Get attachments by resource
// @route   GET /api/v1/attachments/resource/:resource/:resourceId
// @access  Private
exports.getAttachmentsByResource = asyncHandler(async (req, res) => {
  const data = await attachmentService.getAttachmentsByResource(req.params.resource, req.params.resourceId);

  res.status(200).json(data);
});

// @desc    Add attachments by resource
// @route   GET /api/v1/attachments/resource/:resource/:resourceId
// @access  Private
exports.addAttachmentsByResource = asyncHandler(async (req, res) => {
  const payload = {
    resource: req.params.resource,
    resourceId: req.params.resourceId,
    files: req.files,
    uploadedBy: req.context?.user?._id,
  };

  const data = await attachmentService.addAttachments(payload);

  res.status(200).json(data);
});

// @desc    Delete attachment
// @route   DELETE /api/v1/attachments/:id
// @access  Private
exports.deleteAttachment = asyncHandler(async (req, res) => {
  const data = await attachmentService.deleteAttachment(req.params.id);

  res.status(200).json(data);
});
