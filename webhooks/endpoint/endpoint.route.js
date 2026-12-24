const express = require("express");
const router = express.Router();

// Controllers
const endpointController = require("./endpoint.controller");

router.route("/").get(endpointController.getEndpointsWithPagination).post(endpointController.createEndpoint);
router.route("/all").get(endpointController.getAllEndpoints);
router.route("/:id").get(endpointController.getEndpointById).patch(endpointController.updateEndpoint).delete(endpointController.deleteEndpoint);

module.exports = router;
