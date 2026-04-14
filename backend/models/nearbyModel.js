import { query } from "../db.js";

export const upsertLocation = async (userId, latitude, longitude) => {
  await query(
    `INSERT INTO user_locations (user_id, latitude, longitude)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, updated_at = NOW()`,
    [userId, latitude, longitude]
  );
};

export const findNearbyUsers = async (userId) => {
  const result = await query(
    `SELECT u.id AS user_id, u.full_name, u.username, u.user_type,
            COALESCE(p.interests, '[]') AS interests, ul.latitude, ul.longitude,
            um.mood AS current_mood
     FROM user_locations ul
     JOIN users u ON u.id = ul.user_id
     LEFT JOIN profiles p ON p.user_id = u.id
     LEFT JOIN LATERAL (
       SELECT mood FROM user_moods WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1
     ) um ON TRUE
     WHERE u.id != $1`,
    [userId]
  );
  return result.rows;
};
