import express from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { updateProfile, getUserProfile, searchUsers } from "../controllers/authController.js";

const router = express.Router();

// Update own profile
router.put("/update", authenticate, updateProfile);

// Get another user's public profile (used in chat for avatars)
router.get("/:userId/profile", authenticate, getUserProfile);

// Search for users by name or username (used in group creation)
router.get("/search", authenticate, searchUsers);

export default router;