const Boom = require("@hapi/boom");

exports.buildPreview = (message) => {
  if (message.isDeleted) {
    throw Boom.badRequest("This message was deleted");
  }

  if (message.content?.trim()) {
    return message.content.trim().slice(0, 200);
  }

  const attachment = message.attachments?.[0];

  if (!attachment) return "";

  const isImage = attachment.mimeType?.startsWith("image/");

  return `[${isImage ? "Image" : "File"}] ${attachment.originalName || "Attachment"}`;
};
