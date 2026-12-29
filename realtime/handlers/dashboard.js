const Boom = require("@hapi/boom");

// Repositories
const conversationRepository = require("../../modules/conversation/conversation.repository");

// Validations
const conversationValidation = require("../../modules/conversation/conversation.validation");
const workspaceValidation = require("../../modules/workspace/workspace.validation");

// Realtime
const presence = require("../presence");
const emitters = require("../emitters");
const { joinWorkspace } = require("../auth");

// Commons
const { MESSAGE, SOCKET_EVENTS, SOCKET_ROOMS, STATUSES } = require("../../common/constants");

const { requireObjectId } = require("../../common/utils/objectId");

// Environment Variables
const env = require("../../config/env");

// Acknowledgement helpers
const ack = (cb, payload) => {
  if (typeof cb === "function") {
    cb(payload);
  }
};

const fail = (cb, error) => {
  ack(cb, {
    ok: false,
    error: error.message || error,
  });
};

module.exports = async (io, socket) => {
  const { user } = socket.data;

  if (!user) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const userId = String(user._id || user.id);
  const memberships = socket.data.memberships;

  if (!(memberships instanceof Map)) {
    socket.data.memberships = new Map();
  }

  const joinedWorkspaces = socket.data.memberships;
  const conversationRooms = new Map();

  const presenceEvents = {
    [STATUSES.PRESENCE.ONLINE]: SOCKET_EVENTS.AGENT_ONLINE,
    [STATUSES.PRESENCE.AWAY]: SOCKET_EVENTS.AGENT_AWAY,
    [STATUSES.PRESENCE.OFFLINE]: SOCKET_EVENTS.AGENT_OFFLINE,
  };

  // Personal room for this user's notifications and other user-level events.
  await Promise.resolve(socket.join(SOCKET_ROOMS.user(userId))).catch((error) => {
    console.error("[Socket] User room join error:", error);
  });

  // Unregister this socket from workspace presence.
  const leaveWorkspacePresence = async (workspaceId) => {
    const remainingSockets = await presence.unregisterSocket(workspaceId, userId, socket.id);

    // Another tab/socket is still connected for this user.
    if (remainingSockets > 0) {
      return;
    }

    await presence.clearStatus(workspaceId, userId);

    emitters.toWorkspace(workspaceId, SOCKET_EVENTS.AGENT_OFFLINE, {
      userId,
      name: user.name,
      status: STATUSES.PRESENCE.OFFLINE,
    });
  };

  // Leave every conversation room belonging to a workspace.
  const leaveWorkspaceConversations = async (workspaceId) => {
    for (const [conversationId, conversation] of conversationRooms) {
      if (conversation.workspaceId !== workspaceId) {
        continue;
      }

      await socket.leave(SOCKET_ROOMS.conversation(conversationId));

      conversationRooms.delete(conversationId);
    }
  };

  const joinWorkspaceRoom = async (workspaceId) => {
    // Avoid registering presence or joining the room more than once
    // for the same socket.
    if (joinedWorkspaces.has(workspaceId)) {
      return joinedWorkspaces.get(workspaceId);
    }

    // Authorize the user before joining the room.
    const access = await joinWorkspace(socket, workspaceId);

    // Join the Socket.IO workspace room.
    await socket.join(SOCKET_ROOMS.workspace(workspaceId));

    let presenceRegistered = false;

    try {
      // Register this socket for workspace presence.
      await presence.registerSocket(workspaceId, userId, socket.id);

      presenceRegistered = true;

      await presence.setStatus(workspaceId, userId, STATUSES.PRESENCE.ONLINE);

      // The tab was closed while joining, so the disconnect cleanup has already run
      if (!socket.connected) {
        throw Boom.badRequest("Socket disconnected");
      }

      // Store access only after the join and presence operations succeed.
      joinedWorkspaces.set(workspaceId, access);
    } catch (error) {
      // Roll back partial setup.
      if (presenceRegistered) {
        await leaveWorkspacePresence(workspaceId);
      }

      await socket.leave(SOCKET_ROOMS.workspace(workspaceId));

      throw error;
    }

    const avatar = user.avatar?.filePath ? `${env.BASE_URL}/${user.avatar.filePath}` : "";

    emitters.toWorkspace(workspaceId, SOCKET_EVENTS.AGENT_ONLINE, {
      userId,
      name: user.name,
      avatar,
      status: STATUSES.PRESENCE.ONLINE,
    });

    return access;
  };

  // Join workspace
  socket.on("workspace:join", async (payload = {}, cb) => {
    try {
      const workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));
      const access = await joinWorkspaceRoom(workspaceId);

      ack(cb, {
        ok: true,
        workspaceId,
        role: access.role,
        permissions: access.permissions,
      });
    } catch (error) {
      console.error("[Socket] Workspace join error:", error);
      fail(cb, error);
    }
  });

  // Leave workspace
  socket.on("workspace:leave", async (payload = {}, cb) => {
    try {
      const workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));

      if (!joinedWorkspaces.has(workspaceId)) {
        throw Boom.forbidden("Workspace not joined");
      }

      // Leave all conversation rooms belonging to this workspace first.
      await leaveWorkspaceConversations(workspaceId);

      // Leave the workspace room.
      await socket.leave(SOCKET_ROOMS.workspace(workspaceId));

      // Unregister this socket from presence.
      await leaveWorkspacePresence(workspaceId);

      // Remove the workspace from this socket's joined workspaces.
      joinedWorkspaces.delete(workspaceId);

      ack(cb, {
        ok: true,
        workspaceId,
      });
    } catch (error) {
      console.error("[Socket] Workspace leave error:", error);
      fail(cb, error);
    }
  });

  // Join conversation
  socket.on("conversation:join", async (payload = {}, cb) => {
    try {
      const workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));

      if (!joinedWorkspaces.has(workspaceId)) {
        throw Boom.forbidden(MESSAGE.error.auth.forbidden);
      }

      const conversationId = String(requireObjectId(payload.conversationId, "Conversation"));

      // Verify that the conversation belongs to the selected workspace.
      const conversation = await conversationValidation.throwErrorIfConversationDoesNotExistInContextOfWorkspace(conversationId, workspaceId);

      // Avoid duplicate joins.
      if (!conversationRooms.has(conversationId)) {
        await socket.join(SOCKET_ROOMS.conversation(conversationId));

        conversationRooms.set(conversationId, {
          workspaceId,
          visitorId: conversation.visitor?._id ? String(conversation.visitor._id) : null,
        });
      }

      ack(cb, {
        ok: true,
        conversationId,
      });
    } catch (error) {
      console.error("[Socket] Conversation join error:", error);
      fail(cb, error);
    }
  });

  // Leave conversation
  socket.on("conversation:leave", async (payload = {}, cb) => {
    try {
      const conversationId = String(requireObjectId(payload.conversationId, "Conversation"));

      const conversation = conversationRooms.get(conversationId);

      if (!conversation) {
        return ack(cb, {
          ok: true,
          conversationId,
        });
      }

      await socket.leave(SOCKET_ROOMS.conversation(conversationId));

      conversationRooms.delete(conversationId);

      ack(cb, {
        ok: true,
        conversationId,
      });
    } catch (error) {
      console.error("[Socket] Conversation leave error:", error);
      fail(cb, error);
    }
  });

  // The dashboard never sends conversation:join, so the visitor is looked up on the first typing event.
  const typingTargets = new Map();

  const findTypingTarget = async (conversationId) => {
    const known = conversationRooms.get(conversationId) || typingTargets.get(conversationId);

    if (known) {
      return joinedWorkspaces.has(known.workspaceId) ? known : null;
    }

    for (const workspaceId of joinedWorkspaces.keys()) {
      const conversation = await conversationRepository.getConversationByIdAndWorkspaceId(conversationId, workspaceId);

      if (conversation) {
        const target = { workspaceId, visitorId: conversation.visitor?._id ? String(conversation.visitor._id) : null };
        typingTargets.set(conversationId, target);

        return target;
      }
    }

    return null;
  };

  // Relay typing events to other agents and the visitor.
  const relayTyping = (event) => {
    return async (payload = {}) => {
      try {
        const conversationId = String(requireObjectId(payload.conversationId, "Conversation"));

        const conversation = await findTypingTarget(conversationId);

        if (!conversation) {
          return;
        }

        const room = SOCKET_ROOMS.conversation(conversationId);

        const eventPayload = {
          conversationId,
          userId,
          name: user.name,
        };

        // Other dashboard agents in the conversation room.
        socket.to(room).emit(event, eventPayload);

        // The visitor connected to this conversation.
        if (conversation.visitorId) {
          emitters.toVisitor(conversation.visitorId, event, {
            conversationId,
            agent: {
              name: user.name,
            },
          });
        }
      } catch (error) {
        console.error("[Socket] Typing event error:", error);
      }
    };
  };

  // The dashboard and widget send the dotted names (typing.start)
  ["typing:start", SOCKET_EVENTS.TYPING_START].forEach((name) => socket.on(name, relayTyping(SOCKET_EVENTS.TYPING_START)));

  ["typing:stop", SOCKET_EVENTS.TYPING_STOP].forEach((name) => socket.on(name, relayTyping(SOCKET_EVENTS.TYPING_STOP)));

  // Update agent presence.
  socket.on("presence:update", async (payload = {}, cb) => {
    try {
      const workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));

      if (!joinedWorkspaces.has(workspaceId)) {
        throw Boom.forbidden("Workspace not joined");
      }

      const status = Object.values(STATUSES.PRESENCE).includes(payload.status) ? payload.status : STATUSES.PRESENCE.ONLINE;

      await presence.setStatus(workspaceId, userId, status);

      emitters.toWorkspace(workspaceId, presenceEvents[status], {
        userId,
        name: user.name,
        status,
      });

      ack(cb, {
        ok: true,
        status,
      });
    } catch (error) {
      console.error("[Socket] Presence update error:", error);
      fail(cb, error);
    }
  });

  // Keep workspace presence alive.
  socket.on("presence:heartbeat", async (payload = {}) => {
    try {
      const workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));

      if (!joinedWorkspaces.has(workspaceId)) {
        return;
      }

      await presence.heartbeat(workspaceId, userId);
    } catch (error) {
      console.error("[Socket] Presence heartbeat error:", error);
    }
  });

  // The dashboard sends no heartbeat, so an open connection keeps its agent online.
  const presenceTimer = setInterval(
    () => {
      if (!socket.connected) {
        return clearInterval(presenceTimer);
      }

      joinedWorkspaces.forEach((access, workspaceId) => {
        presence.heartbeat(workspaceId, userId).catch((error) => console.error("[Socket] Presence refresh error:", error));
      });
    },
    (env.TTL.PRESENCE * 1000) / 3,
  );

  // Disconnect cleanup.
  socket.on("disconnect", async () => {
    clearInterval(presenceTimer);

    try {
      const workspaceIds = [...joinedWorkspaces.keys()];

      for (const workspaceId of workspaceIds) {
        try {
          await leaveWorkspacePresence(workspaceId);
        } catch (error) {
          console.error(`[Socket] Presence cleanup failed for workspace ${workspaceId}:`, error);
        }
      }

      joinedWorkspaces.clear();
      conversationRooms.clear();

      console.info(`[Socket] Agent disconnected: ${userId}`);
    } catch (error) {
      console.error("[Socket] Disconnect cleanup error:", error);
    }
  });

  // The dashboard names its workspace (the slug from its address) when it connects and never sends workspace:join.
  const { workspace: slug } = socket.handshake.auth || {};

  if (typeof slug === "string" && slug) {
    try {
      const workspace = await workspaceValidation.throwErrorIfWorkspaceSlugDoesNotExist(slug);

      await joinWorkspaceRoom(String(workspace._id));
    } catch (error) {
      console.error("[Socket] Workspace auto join error:", error.message);
    }
  }
};
