const express = require("express");
const router = express.Router();

// Controllers
const sessionController = require("./session.controller");

router.route("/").get(sessionController.getSessionsWithPagination).post(sessionController.createSession);
router.route("/all").get(sessionController.getAllSessions);
router.route("/:id").get(sessionController.getSessionById).patch(sessionController.updateSession).delete(sessionController.deleteSession);

module.exports = router;
