const crypto = require("crypto");

// Repositories
const webhookSubscriptionRepository = require("../../modules/webhookSubscription/webhookSubscription.repository");

// Environment Variables
const env = require("../../config/env");

// Commons
const encryption = require("../../common/utils/encryption");
const safeFetch = require("../../common/utils/safeFetch");

const REQUEST_TIMEOUT = 10000;

const generateSignature = (secret, body) => {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
};

module.exports = async (job) => {
  const { webhookSubscriptionId, event, data, eventId, occurredAt } = job.data.payload;

  const webhookSubscription = await webhookSubscriptionRepository.getWebhookSubscriptionSecretById(webhookSubscriptionId);

  if (!webhookSubscription || !webhookSubscription.isActive) {
    return;
  }

  const payload = {
    id: eventId,
    event,
    createdAt: occurredAt,
    data,
  };

  const body = JSON.stringify(payload);

  const secret = encryption.decrypt(webhookSubscription.secret);
  const signature = generateSignature(secret, body);

  const response = await safeFetch(webhookSubscription.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "user-agent": `${env.APP_NAME}-webhooks/1.0`,

      [`x-${env.APP_NAME}-id`]: eventId,
      [`x-${env.APP_NAME}-event`]: event,
      [`x-${env.APP_NAME}-signature`]: signature,
    },
    body,
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (!response.ok) {
    console.log(`Webhook delivery failed with HTTP status ${response.status}`);
  }

  await response.body?.cancel();

  return {
    status: response.status,
    eventId,
  };
};
