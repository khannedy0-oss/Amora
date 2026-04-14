import jwt from "jsonwebtoken";
import config from "../config.js";

export const signToken = (payload) => {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
};

export const verifyToken = (token) => {
  return jwt.verify(token, config.jwtSecret);
};
