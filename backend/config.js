import dotenv from "dotenv";

dotenv.config();

export default {
  port: process.env.PORT || 4000,  // Itasoma PORT=4000 kutoka .env
  jwtSecret: process.env.JWT_SECRET || "whiteshadow",  // Itasoma kutoka .env
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
};