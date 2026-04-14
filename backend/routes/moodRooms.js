import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  getRooms,
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomMessages,
  sendMessage,
  startGame,
  performGameAction,
  getOrCreateRoom,   // <-- import the new function
} from "../controllers/moodRoomController.js";

const router = express.Router();

router.get("/", authenticate, getRooms);
router.post("/", authenticate, createRoom); // optional (manual creation)
router.post("/:roomId/join", authenticate, joinRoom);
router.post("/:roomId/leave", authenticate, leaveRoom);
router.get("/:roomId/messages", authenticate, getRoomMessages);
router.post("/:roomId/messages", authenticate, sendMessage);
router.post("/:roomId/game/start", authenticate, startGame);
router.post("/:roomId/game/action", authenticate, performGameAction);

// 🔥 NEW: Auto-join or create room for a mood
router.post("/auto-join", authenticate, getOrCreateRoom);

export default router;