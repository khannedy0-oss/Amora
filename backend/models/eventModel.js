import { query } from "../db.js";

export const listEvents = async () => {
  const result = await query(
    `SELECT e.id, e.creator_id, e.title, e.description, e.location, e.event_date AS date, e.visibility, e.created_at,
            u.full_name AS creator_name, u.username AS creator_username,
            COUNT(em.user_id) AS attendee_count
     FROM events e
     JOIN users u ON u.id = e.creator_id
     LEFT JOIN event_members em ON em.event_id = e.id
     GROUP BY e.id, u.full_name, u.username
     ORDER BY e.event_date ASC`,
    []
  );
  return result.rows;
};

export const createEvent = async ({ creatorId, title, description, location, date, visibility }) => {
  const result = await query(
    `INSERT INTO events (creator_id, title, description, location, event_date, visibility)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [creatorId, title, description, location, date, visibility]
  );
  return result.rows[0];
};

export const joinEvent = async (eventId, userId) => {
  await query(`INSERT INTO event_members (event_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [eventId, userId]);
};

export const leaveEvent = async (eventId, userId) => {
  await query(`DELETE FROM event_members WHERE event_id = $1 AND user_id = $2`, [eventId, userId]);
};
