const express = require("express");
const router = express.Router();

// Controllers
const formController = require("./form.controller");

router.route("/").get(formController.getFormsWithPagination).post(formController.createForm);
router.route("/all").get(formController.getAllForms);
router.route("/:id").get(formController.getFormById).patch(formController.updateForm).delete(formController.deleteForm);

module.exports = router;
