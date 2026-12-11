const Boom = require("@hapi/boom");

// Validations
const conversationValidation = require("../../modules/conversation/conversation.validation");

// Realtime
const presence = require("../presence");
const emitter = require("../emitters");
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

exports.registerDashboardHandlers = (io, socket) => {
  const { user } = socket.data;

  if (!user) {
    throw Boom.unauthorized(MESSAGE.error.auth.unauthorized);
  }

  const userId = String(user._id || user.id);
  const memberships = socket.data.memberships;

  if (!(memberships instanceof Map)) {
    socket.data.memberships = new Map();
  }

  // Workspaces joined by this socket:
  // Map<string, { workspace, membership, role, permissions }>
  const joinedWorkspaces = socket.data.memberships;

  // Conversations joined by this socket:
  // Map<string, { workspaceId, visitorId }>
  const conversationRooms = new Map();

  const presenceEvents = {
    [STATUSES.PRESENCE.ONLINE]: SOCKET_EVENTS.AGENT_ONLINE,
    [STATUSES.PRESENCE.AWAY]: SOCKET_EVENTS.AGENT_AWAY,
    [STATUSES.PRESENCE.OFFLINE]: SOCKET_EVENTS.AGENT_OFFLINE,
  };

  // Personal room for this user's notifications and other user-level events.
  Promise.resolve(socket.join(SOCKET_ROOMS.user(userId))).catch((error) => {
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

    emitter.toWorkspace(workspaceId, SOCKET_EVENTS.AGENT_OFFLINE, {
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

  // Join workspace
  socket.on("workspace:join", async (payload = {}, cb) => {
    let workspaceId;
    let presenceRegistered = false;

    try {
      workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));

      // Avoid registering presence or joining the room more than once
      // for the same socket.
      if (joinedWorkspaces.has(workspaceId)) {
        const access = joinedWorkspaces.get(workspaceId);

        return ack(cb, {
          ok: true,
          workspaceId,
          role: access.role,
          permissions: access.permissions,
        });
      }

      // Authorize the user before joining the room.
      const access = await joinWorkspace(socket, workspaceId);

      // Join the Socket.IO workspace room.
      await socket.join(SOCKET_ROOMS.workspace(workspaceId));

      try {
        // Register this socket for workspace presence.
        await presence.registerSocket(workspaceId, userId, socket.id);

        presenceRegistered = true;

        await presence.setStatus(workspaceId, userId, STATUSES.PRESENCE.ONLINE);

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

      emitter.toWorkspace(workspaceId, SOCKET_EVENTS.AGENT_ONLINE, {
        userId,
        name: user.name,
        avatar,
        status: STATUSES.PRESENCE.ONLINE,
      });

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

  // Relay typing events to other agents and the visitor.
  const relayTyping = (event) => {
    async (payload = {}) => {
      try {
        const conversationId = String(requireObjectId(payload.conversationId, "Conversation"));

        const conversation = conversationRooms.get(conversationId);

        if (!conversation) {
          return;
        }

        const room = SOCKET_ROOMS.conversation(conversationId);

        if (!socket.rooms.has(room)) {
          return;
        }

        const eventPayload = {
          conversationId,
          userId,
          name: user.name,
        };

        // Other dashboard agents in the conversation room.
        socket.to(room).emit(event, eventPayload);

        // The visitor connected to this conversation.
        if (conversation.visitorId) {
          emitter.toVisitor(conversation.visitorId, event, {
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

  socket.on("typing:start", relayTyping(SOCKET_EVENTS.TYPING_START));

  socket.on("typing:stop", relayTyping(SOCKET_EVENTS.TYPING_STOP));

  // Update agent presence.
  socket.on("presence:update", async (payload = {}, cb) => {
    try {
      const workspaceId = String(requireObjectId(payload.workspaceId, "Workspace"));

      if (!joinedWorkspaces.has(workspaceId)) {
        throw Boom.forbidden("Workspace not joined");
      }

      const status = Object.values(STATUSES.PRESENCE).includes(payload.status) ? payload.status : STATUSES.PRESENCE.ONLINE;

      await presence.setStatus(workspaceId, userId, status);

      emitter.toWorkspace(workspaceId, presenceEvents[status], {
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

  // Disconnect cleanup.
  socket.on("disconnect", async () => {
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
};
