const asyncHandler = require("express-async-handler");

// Services
const faqService = require("./faq.service");

// @desc    Get all FAQs
// @route   GET /api/v1/workspaces/:slug/faqs/all
// @access  Private
exports.getAllFaqs = asyncHandler(async (req, res) => {
  const filters = {
    ...req.filters,
    workspace: req.context?.workspace?._id,
  };

  const data = await faqService.getAllFaqs(filters);

  res.status(200).json(data);
});

// @desc    Get FAQs with pagination
// @route   GET /api/v1/workspaces/:slug/faqs
// @access  Private
exports.getFaqsWithPagination = asyncHandler(async (req, res) => {
  const payload = {
    filters: { ...req.filters, workspace: req.context?.workspace?._id },
    page: req.pagination.page,
    pageSize: req.pagination.pageSize,
    sort: req.pagination.sort,
  };

  const data = await faqService.getFaqsWithPagination(payload);

  res.status(200).json(data);
});

// @desc    Get FAQ by id
// @route   GET /api/v1/workspaces/:slug/faqs/:id
// @access  Private
exports.getFaqById = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await faqService.getFaqById(payload);

  res.status(200).json(data);
});

// @desc    Create a new FAQ
// @route   POST /api/v1/workspaces/:slug/faqs
// @access  Private
exports.createFaq = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    question: req.body.question,
    answer: req.body.answer,
    isActive: req.body.isActive,
    createdBy: req.context?.user?._id,
  };

  const data = await faqService.createFaq(payload);

  res.status(201).json(data);
});

// @desc    Update FAQ
// @route   PATCH /api/v1/workspaces/:slug/faqs/:id
// @access  Private
exports.updateFaq = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
    question: req.body.question,
    answer: req.body.answer,
    isActive: req.body.isActive,
  };

  const data = await faqService.updateFaq(payload);

  res.status(200).json(data);
});

// @desc    Delete FAQ
// @route   DELETE /api/v1/workspaces/:slug/faqs/:id
// @access  Private
exports.deleteFaq = asyncHandler(async (req, res) => {
  const payload = {
    workspace: req.context?.workspace?._id,
    id: req.params.id,
  };

  const data = await faqService.deleteFaq(payload);

  res.status(200).json(data);
});
