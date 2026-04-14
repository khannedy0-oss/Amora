import { verifyToken } from "./jwtService.js";

let io = null;

export const initSocket = (server) => {
  io = server;

  io.on("connection", (socket) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        socket.disconnect(true);
        return;
      }
      verifyToken(token);
    } catch (error) {
      socket.disconnect(true);
      return;
    }

    socket.on("join_conversation", (conversationId) => {
      if (typeof conversationId === "string") {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on("leave_conversation", (conversationId) => {
      if (typeof conversationId === "string") {
        socket.leave(`conversation:${conversationId}`);
      }
    });

    socket.on("disconnect", () => {
      socket.removeAllListeners();
    });
  });
};

export const emitNewMessage = (conversationId, message) => {
  if (!io) return;
  io.to(`conversation:${conversationId}`).emit("message:new", message);
};

export const emitChatRequestUpdate = (receiverId, payload) => {
  if (!io) return;
  io.emit(`chat_request:${receiverId}`, payload);
};
