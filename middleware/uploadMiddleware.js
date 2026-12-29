const Boom = require("@hapi/boom");
const multer = require("multer");
const fs = require("fs");

// Environment Variables
const env = require("../config/env");

// Common
const { FILE_EXTENSIONS, MIME_TYPES } = require("../common/constants");
const generators = require("../common/generators");

const uploadMiddleware = ({ destination, uploadType = "single", field, allowedMimeTypes = MIME_TYPES.IMAGES, maxFileSize = Number(env.UPLOAD.FILE_SIZE) * 1024 * 1024 }) => {
  if (!destination) {
    throw Boom.badImplementation("Upload destination is required");
  }

  if (!["single", "array", "fields"].includes(uploadType)) {
    throw Boom.badImplementation("Invalid upload type");
  }

  if (!Array.isArray(allowedMimeTypes) || !allowedMimeTypes.length) {
    throw Boom.badImplementation("Allowed MIME types are required");
  }

  if (!Number.isInteger(maxFileSize) || maxFileSize <= 0) {
    throw Boom.badImplementation("Invalid maximum file size");
  }

  const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
      try {
        const uploadPath = typeof destination === "function" ? destination(req, file) : destination;

        if (typeof uploadPath !== "string" || !uploadPath.trim()) {
          throw Boom.badImplementation("Invalid upload destination");
        }

        await fs.promises.mkdir(uploadPath, { recursive: true });

        cb(null, uploadPath);
      } catch (err) {
        cb(Boom.internal("Failed to create upload directory"));
      }
    },

    filename: (req, file, cb) => {
      try {
        // From the checked type, not the client's file name: an .html or .js file here would run on our own domain
        const extension = FILE_EXTENSIONS[file.mimetype];

        if (!extension) {
          return cb(Boom.badRequest("Invalid file extension"));
        }

        const suffix = generators.generateRandomToken({ prefix: "uploads", bytes: 8, encoding: "hex" });

        cb(null, `${suffix}${extension}`);
      } catch (err) {
        cb(Boom.internal("Failed to generate file name"));
      }
    },
  });

  const fileFilter = (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(Boom.badRequest(`Invalid file type: ${file.mimetype}`), false);
    }
    cb(null, true);
  };

  const upload = multer({ storage, fileFilter, limits: { fileSize: maxFileSize } });

  switch (uploadType) {
    case "array":
      if (!field) throw Boom.badImplementation("Field name required for array upload");

      return upload.array(field);

    case "fields":
      if (!Array.isArray(field)) throw Boom.badImplementation("Field array required for fields upload");

      return upload.fields(field);

    case "single":
    default:
      if (!field) throw Boom.badImplementation("Field name required for single upload");

      return upload.single(field);
  }
};

module.exports = uploadMiddleware;
