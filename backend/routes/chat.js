import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  getConversations,
  getMessages,
  sendMessage,
  getRequests,
  updateRequest,
  createRequest,
  deleteRequest,
  getUsers
} from "../controllers/chatController.js";

const router = express.Router();

// Conversation routes
router.get("/conversations", authenticate, getConversations);
router.get("/conversations/:conversationId/messages", authenticate, getMessages);
router.post("/conversations/:conversationId/messages", authenticate, sendMessage);

// Alternative message routes (for compatibility)
router.get("/messages/:conversationId", authenticate, getMessages);
router.post("/messages", authenticate, sendMessage);

// Request routes
router.get("/requests", authenticate, getRequests);
router.post("/requests", authenticate, createRequest);
router.patch("/requests/:requestId", authenticate, updateRequest);
router.delete("/requests/:requestId", authenticate, deleteRequest);

// Users search
router.get("/users", authenticate, getUsers);

export default router;   // <-- THIS LINE IS CRITICAL