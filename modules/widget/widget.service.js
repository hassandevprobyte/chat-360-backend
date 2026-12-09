const lodash = require("lodash");

// Services
const attachmentService = require("../attachment/attachment.service");

// Repositories
const widgetRepository = require("./widget.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./widget.schema");
const widgetValidation = require("./widget.validation");
const websiteValidation = require("../website/website.validation");
const workspaceValidation = require("../workspace/workspace.validation");
const faqValidation = require("../faq/faq.validation");

// Helpers
const attachmentHelpers = require("../attachment/attachment.helper");

// Common
const generators = require("../../common/generators");
const normalizers = require("../../common/normalizers");
const encryption = require("../../common/utils/encryption");
const removeUploadedFiles = require("../../common/utils/removeUploadedFiles");

// Commons
const { MODELS } = require("../../common/constants");

exports.getAllWidgets = async (filters) => {
  return widgetRepository.getAllWidgets(filters);
};

exports.getWidgetsWithPagination = async (payload) => {
  const { filters, page, pageSize, sort } = payload;
  const offset = (page - 1) * pageSize;

  const [widgets, totalCount] = await Promise.all([widgetRepository.getWidgetsWithPagination(filters, offset, pageSize, sort), widgetRepository.getWidgetsCount(filters)]);

  const meta = { totalCount, totalPages: Math.ceil(totalCount / pageSize), page, pageSize };

  return { data: widgets, meta };
};

exports.getWidgetById = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getWidgetById);

  return widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
};

exports.createWidget = async (payload, attachmentPayload) => {
  try {
    const validatedPayload = joi.validate(payload, joiSchema.createWidget);

    await Promise.all([
      workspaceValidation.throwErrorIfWorkspaceDoesNotExist(validatedPayload.workspace),
      websiteValidation.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace(validatedPayload.website, validatedPayload.workspace),
    ]);

    if (validatedPayload.isActive === true) {
      await widgetRepository.deactivateAllWidgets(validatedPayload.workspace, validatedPayload.website);
    }

    if (validatedPayload.settings?.faqs?.length) {
      await faqValidation.throwErrorIfAnyFAQDoesNotExistInContextOfWorkspace(normalizers.normalizeToArray(validatedPayload.settings?.faqs), validatedPayload.workspace);
    }

    const publicKey = generators.generateRandomToken({ prefix: "pk", bytes: 128, encoding: "base64url" });
    validatedPayload.publicKey = encryption.encrypt(publicKey);

    const widget = await widgetRepository.createWidget(validatedPayload);

    const attachments = [
      {
        file: attachmentPayload?.files?.headerLogo,
        field: "settings.header.logo",
      },
      {
        file: attachmentPayload?.files?.headerAvatar,
        field: "settings.header.avatar",
      },
      {
        file: attachmentPayload?.files?.brandLogo,
        field: "settings.branding.logo",
      },
    ];

    const updatePayload = {};

    for (const attachment of attachments) {
      if (!attachment.file?.length) continue;

      await attachmentHelpers.buildAttachmentUpdate({
        update: updatePayload,
        field: attachment.field,
        resource: MODELS.WIDGET,
        resourceId: widget._id,
        files: attachment.file,
        uploadedBy: attachmentPayload.uploadedBy,
      });
    }

    if (!Object.keys(updatePayload).length) {
      return widget;
    }

    return widgetRepository.updateWidgetById(widget._id, updatePayload);
  } catch (error) {
    await removeUploadedFiles({ files: attachmentPayload });
    throw error;
  }
};

exports.updateWidget = async (payload, attachmentPayload) => {
  const validatedPayload = joi.validate(payload, joiSchema.updateWidget);

  const existingWidget = await widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
  const updatePayload = {};

  if (validatedPayload.title && validatedPayload.title !== existingWidget?.title) {
    updatePayload.title = validatedPayload.title;
  }

  if (validatedPayload.isActive !== undefined && validatedPayload.isActive !== existingWidget?.isActive) {
    if (validatedPayload.isActive === true) {
      await widgetRepository.deactivateAllWidgets(String(existingWidget?.workspace?._id), String(existingWidget?.website?._id));
    }
    updatePayload.isActive = validatedPayload.isActive;
  }

  if (validatedPayload.settings && !lodash.isEqual(validatedPayload.settings, existingWidget?.settings)) {
    if (validatedPayload.settings?.faqs?.length) {
      await faqValidation.throwErrorIfAnyFAQDoesNotExistInContextOfWorkspace(normalizers.normalizeToArray(validatedPayload.settings?.faqs), String(existingWidget?.workspace?._id));
    }

    updatePayload.settings = validatedPayload.settings;
  }

  const attachments = [
    {
      field: "settings.header.logo",
      file: attachmentPayload?.header?.logo,
      existingId: existingWidget.settings?.header?.logo?._id,
    },
    {
      field: "settings.header.avatar",
      file: attachmentPayload?.header?.avatar,
      existingId: existingWidget.settings?.header?.avatar?._id,
    },
    {
      field: "settings.branding.logo",
      file: attachmentPayload?.branding?.logo,
      existingId: existingWidget.settings?.branding?.logo?._id,
    },
  ];

  for (const attachment of attachments) {
    await attachmentHelpers.buildAttachmentUpdate({
      update: updatePayload,
      field: attachment.field,
      resource: MODELS.WIDGET,
      resourceId: existingWidget._id,
      removedIds: attachment.existingId ? [attachment.existingId] : [],
      files: attachment.file,
      uploadedBy: attachmentPayload?.uploadedBy,
    });
  }

  if (!Object.keys(updatePayload).length) return existingWidget;

  return widgetRepository.updateWidgetById(validatedPayload.id, updatePayload);
};

exports.deleteWidget = async (payload) => {
  const validatedPayload = joi.validate(payload, joiSchema.getWidgetById);

  await widgetValidation.throwErrorIfWidgetDoesNotExistInContextOfWorkspace(validatedPayload.id, validatedPayload.workspace);
  await attachmentService.deleteAttachmentsByResource(MODELS.WIDGET, validatedPayload.id);
  await widgetRepository.deleteWidgetById(validatedPayload.id);

  return { deletedId: validatedPayload.id };
};
