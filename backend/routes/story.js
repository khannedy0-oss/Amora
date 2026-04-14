// backend/routes/story.js
import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { authenticate } from "../middleware/authMiddleware.js";
import { pool } from "../db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = express.Router();

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, "../uploads/stories");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log("📁 Created uploads directory:", uploadDir);
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|mp4|mov|webm|avi/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    cb(null, true);
  } else {
    cb(new Error("Only images and videos are allowed"));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max
  fileFilter
});

// GET all stories (active within 24 hours)
router.get("/", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    console.log("📖 Fetching stories for user:", userId);
    
    const result = await pool.query(`
      SELECT 
        s.id as story_id,
        s.user_id,
        s.content,
        s.media_url,
        s.media_type,
        s.created_at,
        u.full_name,
        u.username
      FROM stories s
      JOIN users u ON s.user_id = u.id
      WHERE s.created_at > NOW() - INTERVAL '24 hours'
      ORDER BY s.created_at DESC
    `);
    
    console.log(`📖 Found ${result.rows.length} stories`);
    res.json({ stories: result.rows });
  } catch (error) {
    console.error("❌ Get stories error:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET single story by ID
router.get("/:id", authenticate, async (req, res) => {
  try {
    const storyId = req.params.id;
    
    const result = await pool.query(`
      SELECT 
        s.id as story_id,
        s.user_id,
        s.content,
        s.media_url,
        s.media_type,
        s.created_at,
        u.full_name,
        u.username
      FROM stories s
      JOIN users u ON s.user_id = u.id
      WHERE s.id = $1 AND s.created_at > NOW() - INTERVAL '24 hours'
    `, [storyId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Story not found or expired" });
    }
    
    res.json({ story: result.rows[0] });
  } catch (error) {
    console.error("❌ Get story error:", error);
    res.status(500).json({ error: error.message });
  }
});

// POST create text story
router.post("/", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const { content } = req.body;
    
    console.log("📝 Creating text story for user:", userId);
    
    if (!content || !content.trim()) {
      return res.status(400).json({ error: "Content is required" });
    }
    
    const result = await pool.query(`
      INSERT INTO stories (user_id, content, created_at, expires_at)
      VALUES ($1, $2, NOW(), NOW() + INTERVAL '24 hours')
      RETURNING *
    `, [userId, content.trim()]);
    
    console.log("✅ Text story created:", result.rows[0].id);
    
    res.json({ 
      success: true, 
      story: result.rows[0],
      message: "Story published successfully"
    });
  } catch (error) {
    console.error("❌ Create story error:", error);
    res.status(500).json({ error: error.message });
  }
});

// POST create story with media upload
router.post("/upload", authenticate, upload.single("media"), async (req, res) => {
  try {
    console.log("📸 Upload request received");
    console.log("📸 File:", req.file);
    console.log("📸 Body:", req.body);
    console.log("📸 User:", req.user.id);
    
    const userId = req.user.id;
    const { content } = req.body;
    const mediaFile = req.file;
    
    if (!mediaFile) {
      console.log("❌ No media file received");
      return res.status(400).json({ error: "Media file is required" });
    }
    
    console.log("📸 File saved as:", mediaFile.filename);
    console.log("📸 File size:", mediaFile.size);
    console.log("📸 File mimetype:", mediaFile.mimetype);
    
    const mediaUrl = `/uploads/stories/${mediaFile.filename}`;
    const mediaType = mediaFile.mimetype.startsWith("image/") ? "image" : "video";
    
    console.log("📸 Saving to database:", { userId, content, mediaUrl, mediaType });
    
    const result = await pool.query(`
      INSERT INTO stories (user_id, content, media_url, media_type, created_at, expires_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW() + INTERVAL '24 hours')
      RETURNING *
    `, [userId, content || null, mediaUrl, mediaType]);
    
    console.log("✅ Story saved to database, ID:", result.rows[0].id);
    
    res.json({ 
      success: true, 
      story: result.rows[0],
      message: "Story published successfully"
    });
  } catch (error) {
    console.error("❌ Upload story error:", error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE story by ID
router.delete("/:id", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const storyId = req.params.id;
    
    console.log(`🗑️ Deleting story ${storyId} for user ${userId}`);
    
    // First get the story to check if it exists and get media file
    const story = await pool.query(
      "SELECT * FROM stories WHERE id = $1 AND user_id = $2",
      [storyId, userId]
    );
    
    if (story.rows.length === 0) {
      return res.status(404).json({ error: "Story not found" });
    }
    
    // Delete media file if exists
    if (story.rows[0].media_url) {
      const mediaPath = path.join(__dirname, "..", story.rows[0].media_url);
      if (fs.existsSync(mediaPath)) {
        fs.unlinkSync(mediaPath);
        console.log(`🗑️ Deleted media file: ${mediaPath}`);
      }
    }
    
    // Delete from database
    const result = await pool.query(
      "DELETE FROM stories WHERE id = $1 AND user_id = $2 RETURNING *",
      [storyId, userId]
    );
    
    console.log(`✅ Story ${storyId} deleted successfully`);
    
    res.json({ 
      success: true, 
      message: "Story deleted successfully" 
    });
  } catch (error) {
    console.error("❌ Delete story error:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET user's own stories
router.get("/my", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const result = await pool.query(`
      SELECT 
        id as story_id,
        content,
        media_url,
        media_type,
        created_at,
        expires_at
      FROM stories
      WHERE user_id = $1 AND created_at > NOW() - INTERVAL '24 hours'
      ORDER BY created_at DESC
    `, [userId]);
    
    res.json({ stories: result.rows });
  } catch (error) {
    console.error("❌ Get my stories error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Check if user has an active story
router.get("/check/active", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const result = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM stories 
        WHERE user_id = $1 AND created_at > NOW() - INTERVAL '24 hours'
      ) as has_active_story
    `, [userId]);
    
    res.json({ hasActiveStory: result.rows[0].has_active_story });
  } catch (error) {
    console.error("❌ Check active story error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;