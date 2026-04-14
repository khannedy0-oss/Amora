// backend/routes/nearby.js
import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { handleNearby } from "../controllers/nearbyController.js";

const router = express.Router();

router.post("/", authenticate, handleNearby);

export default router;