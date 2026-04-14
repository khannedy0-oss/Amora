import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import cors from "cors";
import config from "./config.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import profileRoutes from "./routes/profile.js";
import matchRoutes from "./routes/match.js";
import nearbyRoutes from "./routes/nearby.js";
import moodRoutes from "./routes/mood.js";
import storyRoutes from "./routes/story.js";
import matchesRoutes from "./routes/matches.js";
import eventsRoutes from "./routes/events.js";
import chatRoutes from "./routes/chat.js";
import moodRoomsRoutes from "./routes/moodRooms.js";   // ← import moved to top
import { ensureDatabase, pool } from "./db-init.js";
import fs from "fs";

dotenv.config({ override: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
const storiesDir = path.join(uploadsDir, "stories");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log("📁 Created uploads directory");
}
if (!fs.existsSync(storiesDir)) {
  fs.mkdirSync(storiesDir, { recursive: true });
  console.log("📁 Created stories directory");
}

// Enhanced CORS configuration
const allowedOrigins = [
  config.clientOrigin,
  'http://localhost:5173',
  'http://localhost:8080',
  'http://localhost:3000',
  'http://localhost:4000'
].filter(Boolean);

app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('Blocked origin:', origin);
      callback(null, true);
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
}));

// Handle preflight requests
app.options('*', cors());

// Increase limit for file uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files from uploads directory
app.use("/uploads", express.static(uploadsDir));

// Middleware to attach database pool to req object
app.use((req, res, next) => {
  req.db = pool;
  next();
});

// Logging middleware for debugging
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

app.get("/", (req, res) => {
  res.send("🔥 CampusMatch backend is running");
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/match", matchRoutes);
app.use("/api/nearby", nearbyRoutes);
app.use("/api/mood", moodRoutes);
app.use("/api/stories", storyRoutes);
app.use("/api/matches", matchesRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/mood-rooms", moodRoomsRoutes);   // ← now correctly placed before 404

// 404 handler for undefined routes
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.url} not found` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err);
  res.status(500).json({ 
    error: "Internal server error",
    message: err.message 
  });
});

const PORT = config.port || 5000;

const startServer = async () => {
  try {
    await ensureDatabase();
    app.listen(PORT, () => {
      console.log(`🚀 CampusMatch backend running on http://localhost:${PORT}`);
      console.log(`📍 CORS enabled for origins:`, allowedOrigins);
      console.log(`📁 Uploads directory: ${uploadsDir}`);
      console.log(`📁 Stories directory: ${storiesDir}`);
    });
  } catch (error) {
    console.error("Failed to initialize database", error);
    process.exit(1);
  }
};

startServer();