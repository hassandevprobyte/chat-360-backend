const express = require("express");
const router = express.Router();

// Controllers
const membershipController = require("./membership.controller");

router.route("/").get(membershipController.getMembershipsWithPagination).post(membershipController.createMembership);
router.route("/all").get(membershipController.getAllMemberships);
router.route("/:id").get(membershipController.getMembershipById).patch(membershipController.updateMembership).delete(membershipController.deleteMembership);

module.exports = router;
