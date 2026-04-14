import { query } from "../db.js";

export const createProfile = async (userId) => {
  await query(`INSERT INTO profiles (user_id, bio, picture_url, interests) VALUES ($1, '', '', '[]')`, [userId]);
};

export const getProfileByUserId = async (userId) => {
  const result = await query(`SELECT * FROM profiles WHERE user_id = $1`, [userId]);
  return result.rows[0] || null;
};

export const updateProfile = async (userId, { bio, interests, picture_url }) => {
  const interestList = Array.isArray(interests) ? interests : [];
  await query(
    `UPDATE profiles SET bio = $1, interests = $2, picture_url = $3, updated_at = NOW() WHERE user_id = $4`,
    [bio || "", JSON.stringify(interestList), picture_url || "", userId]
  );
};
