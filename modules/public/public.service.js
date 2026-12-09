// Services
const visitorService = require("../visitor/visitor.service");

// Repositories
const conversationRepository = require("../conversation/conversation.repository");

// Validations
const joi = require("../../config/joi");
const joiSchema = require("./public.schema");

// Helpers
const publicHelpers = require("./public.helper");
const widgetHelpers = require("../widget/widget.helper");
const visitortHelpers = require("../visitor/visitor.helper");

exports.createVisitor = async (publicKey, payload, req) => {
  const validatedPayload = joi.validate(payload, joiSchema.createVisitor);

  const { widget, website, workspace } = await widgetHelpers.resolveByPublicKey(publicKey);

  widgetHelpers.assertOriginAllowed(website, req);

  const visitorPayload = {
    ...validatedPayload,
    workspace: workspace._id,
    website: website._id,
    widget: widget._id,
  };

  const visitor = await visitorService.createVisitor(visitorPayload);

  const visitorToken = visitortHelpers.signVisitorToken({
    visitorId: visitor._id,
    workspaceId: workspace._id,
    websiteId: website._id,
    widgetId: widget._id,
    anonymousId: visitor.anonymousId,
  });

  const conversation = await conversationRepository.getConversationByVisitorIdAndWorkspaceId(visitor._id, workspace._id);

  return {
    visitorToken,
    visitor: publicHelpers.transformVisitorPayload(visitor),
    activeConversation: conversation ? await publicHelpers.transformConversationPayload(conversation) : null,
  };
};

exports.getWidget = async (publicKey, req) => {
  const { widget, website, worksapce } = await widgetHelpers.resolveByPublicKey(publicKey);

  widgetHelpers.assertOriginAllowed(website, req);

  widgetHelpers.transformPublicWidgetConfig(widget, { website });
};
