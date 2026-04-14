import { query } from "../db.js";

export const findByEmailOrUsername = async (identifier) => {
  const result = await query(
    "SELECT id, email, password_hash FROM users WHERE email = $1 OR username = $2",
    [identifier.toLowerCase(), identifier.toLowerCase()]
  );
  return result.rows[0] || null;
};

export const createUser = async ({ fullName, username, email, passwordHash, userType, preference }) => {
  const result = await query(
    `INSERT INTO users (full_name, username, email, password_hash, user_type, relationship_preference)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [fullName, username, email, passwordHash, userType, preference]
  );
  return result.rows[0];
};

export const getUserById = async (id) => {
  const result = await query("SELECT id, full_name, username, email, user_type, relationship_preference, is_vip, vip_until FROM users WHERE id = $1", [id]);
  return result.rows[0] || null;
};
