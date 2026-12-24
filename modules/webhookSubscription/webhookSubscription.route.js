const express = require("express");
const router = express.Router();

// Controllers
const webhookSubscriptionController = require("./webhookSubscription.controller");

router.route("/").get(webhookSubscriptionController.getWebhookSubscriptionsWithPagination).post(webhookSubscriptionController.createWebhookSubscription);
router.route("/all").get(webhookSubscriptionController.getAllWebhookSubscriptions);
router
  .route("/:id")
  .get(webhookSubscriptionController.getWebhookSubscriptionById)
  .patch(webhookSubscriptionController.updateWebhookSubscription)
  .delete(webhookSubscriptionController.deleteWebhookSubscription);

module.exports = router;
