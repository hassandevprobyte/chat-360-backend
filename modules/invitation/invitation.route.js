const express = require("express");
const router = express.Router();

// Controllers
const invitationController = require("./invitation.controller");

router.route("/").get(invitationController.getInvitationsWithPagination).post(invitationController.createInvitation);
router.route("/all").get(invitationController.getAllInvitations);
router.route("/accept").patch(invitationController.acceptInvitation);
router.route("/revoke").patch(invitationController.revokeInvitation);
router.route("/:id").get(invitationController.getInvitationById).patch(invitationController.updateInvitation).delete(invitationController.deleteInvitation);

module.exports = router;
