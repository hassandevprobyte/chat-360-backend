const Boom = require("@hapi/boom");

// Repositories
const workspaceRepository = require("./workspace.repository");

// Common
const generators = require("../../common/generators");

// Environment Variables
const { env } = require("../../config");

exports.generateeWorkspaceSlug = async () => {
  for (let attempt = 0; attempt < env.WORKSPACE.SLUG_MAX_ATTEMPTS; attempt++) {
    const slug = generators.generateRandomToken({
      bytes: env.WORKSPACE.SLUG_LENGTH,
      encoding: "base64url",
    });

    const exists = await workspaceRepository.getWorkspaceBySlug(slug);

    if (!exists) return slug;
  }

  throw Boom.conflict("Unable to generate a unique workspace slug. Please try again later.");
};
