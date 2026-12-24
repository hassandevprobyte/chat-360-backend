// Repositories
const webhookSubscriptionRepository = require("../../modules/webhookSubscription/webhookSubscription.repository");

// Jobs
const queue = require("../queue");

// Commons
const { JOBS, QUEUES } = require("../../common/constants");
const generators = require("../../common/generators");

exports.publish = async ({ workspaceId, websiteId, event, data }) => {
  try {
    const webhookSubscriptions = await webhookSubscriptionRepository.getActiveWebhookSubscriptions(workspaceId, websiteId, event);

    if (!webhookSubscriptions.length) {
      return [];
    }

    const jobs = await Promise.all(
      webhookSubscriptions.map((subscription) =>
        queue.enqueue(QUEUES.WEBHOOKS, JOBS.DELIVER_WEBHOOK, {
          webhookSubscriptionId: subscription._id,
          event,
          data,
          eventId: generators.generateRandomToken(),
          occurredAt: new Date().toISOString(),
        }),
      ),
    );

    return jobs;
  } catch (error) {
    console.log(error);
  }
};
