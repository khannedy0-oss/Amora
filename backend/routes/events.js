// backend/routes/events.js
import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent
} from "../controllers/eventController.js";

const router = express.Router();

router.get("/", authenticate, listEvents);
router.get("/:id", authenticate, getEvent);
router.post("/", authenticate, createEvent);
router.put("/:id", authenticate, updateEvent);
router.delete("/:id", authenticate, deleteEvent);

export default router;