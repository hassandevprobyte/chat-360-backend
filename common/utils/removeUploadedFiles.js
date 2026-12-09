const Boom = require("@hapi/boom");
const fs = require("fs/promises");
const path = require("path");

// Config
const { env } = require("../../config");

const UPLOAD_DIRECTORY = path.resolve(env.UPLOAD.DIRECTORY);

const collectPaths = (input) => {
  if (!input) return [];

  if (Array.isArray(input)) {
    return input.flatMap(collectPaths);
  }

  if (typeof input !== "object") return [];

  if (typeof input.path === "string" && input.path) {
    return [input.path];
  }

  return Object.values(input).flatMap(collectPaths);
};

const removeUploadedFiles = async ({ files } = {}) => {
  const paths = [...new Set(collectPaths(files))];

  const results = await Promise.allSettled(
    paths.map(async (filePath) => {
      const resolvedPath = path.resolve(filePath);

      if (resolvedPath === UPLOAD_DIRECTORY || !resolvedPath.startsWith(`${UPLOAD_DIRECTORY}${path.sep}`)) {
        throw Boom.badImplementation("Invalid file upload path");
      }

      await fs.unlink(resolvedPath);

      return resolvedPath;
    }),
  );

  return results.map((result, index) => ({
    path: paths[index],
    success: result.status === "fulfilled",
    error: result.status === "rejected" && result.reason?.code !== "ENOENT" ? result.reason.message : null,
  }));
};

module.exports = removeUploadedFiles;
