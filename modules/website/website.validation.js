const Boom = require("@hapi/boom");

// Repositories
const websiteRepository = require("./website.repository");

// Common
const sanitize = require("../../common/utils/sanitize");

// Constants
const { MESSAGE: message } = require("../../common/constants");

exports.throwErrorIfWebsiteDoesNotExistInContextOfWorkspace = async (websiteId, workspaceId) => {
  const website = await websiteRepository.getWebsiteByIdAndWorkspaceId(websiteId, workspaceId);

  if (!website) {
    throw Boom.notFound(message.error.website.notFound);
  }

  return website;
};

exports.throwErrorIfWebsiteDomainExists = async (workspaceId, domain) => {
  const website = await websiteRepository.getWebsiteByDomain(workspaceId, domain);

  if (website) {
    throw Boom.notFound(message.error.website.domainExists);
  }
};

exports.throwErrorIfAllowedDomainDoesNotExist = async (websiteId, domain) => {
  const website = await websiteRepository.getWebsiteById(websiteId);
  const domains = [website?.domain, ...(website?.allowedDomains || [])];

  const isAllowed = domains.some((allowed) => sanitize.domainMatches(domain, allowed));

  if (!isAllowed) {
    throw Boom.forbidden(message.error.website.allowedDomainNotFound);
  }

  return website;
};
