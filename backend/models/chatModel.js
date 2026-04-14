import { query } from "../db.js";

export const findConversationBetween = async (userA, userB) => {
  const result = await query(
    `SELECT id, participant_1, participant_2 FROM conversations
     WHERE (participant_1 = $1 AND participant_2 = $2) OR (participant_1 = $2 AND participant_2 = $1) LIMIT 1`,
    [userA, userB]
  );
  return result.rows[0] || null;
};

export const createConversation = async (userA, userB) => {
  const result = await query(`INSERT INTO conversations (participant_1, participant_2) VALUES ($1, $2) RETURNING *`, [userA, userB]);
  return result.rows[0];
};

export const addMessage = async (conversationId, senderId, content) => {
  const result = await query(
    `INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3)
     RETURNING id, conversation_id, sender_id, content, is_read, created_at`,
    [conversationId, senderId, content]
  );
  return result.rows[0];
};
