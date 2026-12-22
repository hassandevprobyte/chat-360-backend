// Configs
const { createSocketServer } = require("../config/socket");

// Realtime
const { socketAuth } = require("./auth");
const emitters = require("./emitters");

// Handlers
const registerWidgetHandlers = require("./handlers/widget");
const registerDashboardHandlers = require("./handlers/dashboard");

// Commons
const { TYPES } = require("../common/constants");

const initRealtime = async (httpServer) => {
  const io = createSocketServer(httpServer);
  io.use(socketAuth);

  io.on("connection", async (socket) => {
    const type = socket.data.type;
    console.log({ socketId: socket.id, type }, "Socket connected".bgGreen.black);

    switch (type) {
      case TYPES.SOCKET.WIDGET:
        await registerWidgetHandlers(io, socket);
        break;

      case TYPES.SOCKET.DASHBOARD:
        await registerDashboardHandlers(io, socket);
        break;

      default:
        socket.disconnect(true);
        return;
    }

    socket.on("error", (err) => console.log({ err, socketId: socket.id }, "Socket error".bgRed.black));
  });

  await emitters.subscribeBridge();
  return io;
};

module.exports = initRealtime;
