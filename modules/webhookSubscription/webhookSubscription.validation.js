const Boom = require("@hapi/boom");

// Respositories
const webhookSubscriptionRepository = require("./webhookSubscription.repository");

// Constants
const { MESSAGE } = require("../../common/constants");

exports.throwErrorIfWebhookSubscriptionDoesNotExistInContextOfWorkspace = async (webhookSubscriptionId, workspaceId) => {
  const webhookSubscription = await webhookSubscriptionRepository.getWebhookSubscriptionByIdAndWorkspaceId(webhookSubscriptionId, workspaceId);

  if (!webhookSubscription) {
    throw Boom.notFound(MESSAGE.error.webhookSubscription.notFound);
  }

  return webhookSubscription;
};
