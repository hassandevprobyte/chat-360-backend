const express = require("express");
const router = express.Router();

// Controllers
const notificationController = require("./notification.controller");

router.route("/").get(notificationController.getNotificationsWithPagination).post(notificationController.createNotification);
router.route("/all").get(notificationController.getAllNotifications).patch(notificationController.readAllNotifications);
router.route("/unread-count").get(notificationController.getUnreadNotificationsCount);
router.route("/:id").patch(notificationController.readNotification);

module.exports = router;
