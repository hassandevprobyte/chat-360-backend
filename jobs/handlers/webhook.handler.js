// Repositories
const webhookSubscriptionRepository = require("../../modules/webhookSubscription/webhookSubscription.repository");

// Jobs
const queue = require("../queues");

// Commons
const { JOBS, QUEUES } = require("../../common/constants");
const generators = require("../../common/generators");

exports.publish = async ({ workspace, website, event, data }) => {
  try {
    const webhookSubscriptions = await webhookSubscriptionRepository.getActiveWebhookSubscriptions(workspace?._id, website?._id, event);

    if (!webhookSubscriptions.length) {
      return [];
    }

    const jobs = await Promise.all(
      webhookSubscriptions.map((webhookSubscription) =>
        queue.enqueue(QUEUES.WEBHOOK, JOBS.DELIVER_WEBHOOK, {
          webhookSubscriptionId: webhookSubscription._id,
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
