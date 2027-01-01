exports.transformWebhookSubscription = (webhookSubscription, secret) => {
  return {
    ...webhookSubscription.toObject(),
    secret,
  };
};
