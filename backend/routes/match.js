import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { findMatches } from "../controllers/matchController.js";

const router = express.Router();
router.get("/find", authenticate, findMatches);

export default router;
