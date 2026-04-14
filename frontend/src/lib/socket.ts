import { io, type Socket } from "socket.io-client";
import { getToken } from "./api";

let socket: Socket | null = null;

const getSocketUrl = () => {
  const apiUrl = import.meta.env.VITE_API_URL;
  if (!apiUrl || apiUrl === "/api") {
    return "/";
  }
  return apiUrl;
};

export const getSocket = () => {
  if (socket) return socket;
  socket = io(getSocketUrl(), {
    auth: { token: getToken() },
    autoConnect: false,
    transports: ["websocket"],
    path: "/socket.io",
  });
  return socket;
};

export const connectSocket = () => {
  const instance = getSocket();
  if (!instance.connected) {
    instance.connect();
  }
  return instance;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
