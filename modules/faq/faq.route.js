const express = require("express");
const router = express.Router();

// Controllers
const faqController = require("./faq.controller");

// Routes
router.route("/").get(faqController.getFaqsWithPagination).post(faqController.createFaq);
router.route("/all").get(faqController.getAllFaqs);
router.route("/:id").get(faqController.getFaqById).patch(faqController.updateFaq).delete(faqController.deleteFaq);

module.exports = router;
