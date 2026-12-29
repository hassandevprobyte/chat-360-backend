const Boom = require("@hapi/boom");

// Services
const visitorService = require("../../modules/visitor/visitor.service");

// Repositories
const conversationRepository = require("../../modules/conversation/conversation.repository");

// Realtime
const presence = require("../presence");
const emitters = require("../emitters");

// Commons
const sanitize = require("../../common/utils/sanitize");
const { MESSAGE, SOCKET_EVENTS, SOCKET_ROOMS } = require("../../common/constants");
const { isObjectId, idEquals } = require("../../common/utils/objectId");

module.exports = async (io, socket) => {
  const { workspace, visitor } = socket.data;

  if (!workspace || !visitor) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  socket.join(SOCKET_ROOMS.visitor(visitor?._id));
  await presence.setVisitorOnline(workspace?._id, visitor?._id).catch(() => {});

  const ownsConversation = async (conversationId) => {
    if (!isObjectId(conversationId)) {
      return null;
    }

    const conversation = await conversationRepository.getConversationByIdAndWorkspaceId(conversationId, workspace?._id);

    if (!conversation || !idEquals(conversation?.visitor?._id, visitor?._id)) {
      return null;
    }

    return conversation;
  };

  const relayTyping = (event) => {
    return async ({ conversationId } = {}) => {
      try {
        const conversation = await ownsConversation(conversationId);
        if (!conversation) {
          return;
        }

        const payload = {
          conversationId: String(conversation?._id),
          visitorId: visitor?._id,
          name: visitor?.name || null,
        };

        emitters.toConversation(conversation?._id, event, payload);
        emitters.toWorkspace(workspace?._id, event, payload);
      } catch (error) {
        console.error(`[Socket] error:`, error);
      }
    };
  };

  // The dashboard and widget send the dotted names (typing.start)
  ["typing:start", SOCKET_EVENTS.TYPING_START].forEach((name) => socket.on(name, relayTyping(SOCKET_EVENTS.TYPING_START)));

  ["typing:stop", SOCKET_EVENTS.TYPING_STOP].forEach((name) => socket.on(name, relayTyping(SOCKET_EVENTS.TYPING_STOP)));

  socket.on("activity", async (payload = {}) => {
    try {
      const now = new Date();

      const updatePayload = {
        id: visitor?._id,
        workspace: workspace?._id,
        lastSeenAt: now,
        lastActiveAt: now,
        isOnline: true,
      };

      if (typeof payload?.page === "string" && payload.page.trim()) {
        const currentPage = sanitize.safePageUrl(payload.page);

        if (currentPage) {
          updatePayload.currentPage = currentPage;
        }
      }

      await visitorService.updateVisitor(updatePayload);
      await presence.setVisitorOnline(workspace?._id, visitor?._id).catch(() => {});

      if (updatePayload.currentPage) {
        emitters.toWorkspace(workspace?._id, SOCKET_EVENTS.VISITOR_UPDATED, {
          visitorId: String(visitor?._id),
          currentPage: updatePayload.currentPage,
        });
      }

      return { tracked: true };
    } catch (error) {
      console.error(`[Socket] error:`, error);
    }
  });

  socket.on("heartbeat", async () => {
    try {
      await presence.setVisitorOnline(workspace?._id, visitor?._id).catch(() => {});
    } catch (error) {
      console.error(`[Socket] error:`, error);
    }
  });

  socket.on("disconnect", async () => {
    try {
      const remainingSockets = await io
        .in(SOCKET_ROOMS.visitor(visitor?._id))
        .fetchSockets()
        .catch(() => []);

      if (remainingSockets.length > 0) {
        return;
      }

      await presence.setVisitorOffline(workspace?._id, visitor?._id);

      await visitorService.updateVisitor({
        id: visitor?._id,
        workspace: workspace?._id,
        isOnline: false,
      });

      emitters.toWorkspace(String(workspace?._id), SOCKET_EVENTS.VISITOR_OFFLINE, { visitorId: String(visitor?._id) });
    } catch (error) {
      console.error(`[Socket] error:`, error);
    }
  });
};
