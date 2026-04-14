import { query } from "../db.js";

export const getLatestMood = async (userId) => {
  const result = await query(`SELECT mood, created_at FROM user_moods WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId]);
  return result.rows[0] || null;
};

export const insertMood = async (userId, mood) => {
  const result = await query(`INSERT INTO user_moods (user_id, mood) VALUES ($1, $2) RETURNING mood, created_at`, [userId, mood]);
  return result.rows[0];
};
