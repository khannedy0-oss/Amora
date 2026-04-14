import { pool } from "../db.js";

const MAX_PARTICIPANTS = 10; // move to top

export const getRooms = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(`
      SELECT r.*, 
        (SELECT COUNT(*) FROM mood_room_participants WHERE room_id = r.id) as participant_count,
        EXISTS(SELECT 1 FROM mood_room_participants WHERE room_id = r.id AND user_id = $1) as joined
      FROM mood_rooms r
      WHERE r.expires_at > NOW()
      ORDER BY r.created_at DESC
    `, [userId]);
    res.json({ rooms: result.rows });
  } catch (error) {
    console.error("Get rooms error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const createRoom = async (req, res) => {
  try {
    const { mood_type } = req.body;
    const userId = req.user.id;
    const result = await pool.query(
      "INSERT INTO mood_rooms (mood_type, created_by) VALUES ($1, $2) RETURNING *",
      [mood_type, userId]
    );
    await pool.query(
      "INSERT INTO mood_room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [result.rows[0].id, userId]
    );
    res.status(201).json({ room: result.rows[0] });
  } catch (error) {
    console.error("Create room error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const joinRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;
    await pool.query(
      "INSERT INTO mood_room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [roomId, userId]
    );
    res.json({ success: true });
  } catch (error) {
    console.error("Join room error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const leaveRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;
    await pool.query(
      "DELETE FROM mood_room_participants WHERE room_id = $1 AND user_id = $2",
      [roomId, userId]
    );
    res.json({ success: true });
  } catch (error) {
    console.error("Leave room error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Corrected getOrCreateRoom function
export const getOrCreateRoom = async (req, res) => {
  try {
    const userId = req.user.id;
    const { mood_type } = req.body;

    if (!mood_type) {
      return res.status(400).json({ error: "Mood type is required" });
    }

    // Find an active room of this mood with available capacity (< MAX_PARTICIPANTS)
    const result = await pool.query(`
      SELECT r.*, 
        (SELECT COUNT(*) FROM mood_room_participants WHERE room_id = r.id) as participant_count
      FROM mood_rooms r
      WHERE r.mood_type = $1
        AND r.expires_at > NOW()
        AND (SELECT COUNT(*) FROM mood_room_participants WHERE room_id = r.id) < $2
      LIMIT 1
    `, [mood_type, MAX_PARTICIPANTS]);

    let room;
    if (result.rows.length === 0) {
      const newRoom = await pool.query(
        `INSERT INTO mood_rooms (mood_type, created_by) VALUES ($1, $2) RETURNING *`,
        [mood_type, userId]
      );
      room = newRoom.rows[0];
    } else {
      room = result.rows[0];
    }

    await pool.query(
      `INSERT INTO mood_room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [room.id, userId]
    );

    res.json({ room });
  } catch (error) {
    console.error("Get or create room error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getRoomMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    const result = await pool.query(`
      SELECT m.*, u.full_name, u.id as user_id
      FROM mood_room_messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.room_id = $1
      ORDER BY m.created_at ASC
    `, [roomId]);
    const messages = result.rows.map(m => ({
      ...m,
      full_name: m.full_name.split(' ')[0],
    }));
    res.json({ messages });
  } catch (error) {
    console.error("Get messages error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { message, is_game_action } = req.body;
    const userId = req.user.id;
    const result = await pool.query(
      "INSERT INTO mood_room_messages (room_id, user_id, message, is_game_action) VALUES ($1, $2, $3, $4) RETURNING *",
      [roomId, userId, message, is_game_action || false]
    );
    res.status(201).json({ message: result.rows[0] });
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({ error: error.message });
  }
};

// ---------- Truth or Dare Game ----------
export const startGame = async (req, res) => {
  try {
    const { roomId } = req.params;
    const participants = await pool.query(
      "SELECT user_id FROM mood_room_participants WHERE room_id = $1",
      [roomId]
    );
    if (participants.rows.length < 2) {
      return res.status(400).json({ error: "Need at least 2 players to start game" });
    }
    const randomIndex = Math.floor(Math.random() * participants.rows.length);
    const currentPlayer = participants.rows[randomIndex].user_id;
    await pool.query(
      `INSERT INTO mood_room_games (room_id, current_player_id) VALUES ($1, $2)
       ON CONFLICT (room_id) DO UPDATE SET current_player_id = $2, last_action_at = NOW()`,
      [roomId, currentPlayer]
    );
    res.json({ current_player_id: currentPlayer });
  } catch (error) {
    console.error("Start game error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const performGameAction = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { action_type } = req.body;
    const userId = req.user.id;
    
    const game = await pool.query(
      "SELECT current_player_id FROM mood_room_games WHERE room_id = $1",
      [roomId]
    );
    if (game.rows.length === 0 || game.rows[0].current_player_id !== userId) {
      return res.status(403).json({ error: "Not your turn" });
    }
    
    const room = await pool.query("SELECT mood_type FROM mood_rooms WHERE id = $1", [roomId]);
    const mood = room.rows[0]?.mood_type || "chill";
    
    const truthQuestions = {
      love: "What's the most romantic thing you've ever done?",
      talk: "What topic could you talk about for hours?",
      chill: "What's your favorite way to relax?",
      party: "What's the wildest party you've attended?",
      deep_talk: "What's a fear you've never shared?"
    };
    const dareChallenges = {
      love: "Send a virtual hug to someone in the room (mention them by name)",
      talk: "Share a funny fact about yourself",
      chill: "Describe your perfect lazy Sunday",
      party: "Do 10 jumping jacks and type 'done'",
      deep_talk: "Write a short poem about the current mood"
    };
    
    let content = "";
    if (action_type === "truth") {
      content = truthQuestions[mood] || "What's something you've never told anyone?";
    } else {
      content = dareChallenges[mood] || "Share a selfie (text only) describing it.";
    }
    
    await pool.query(
      `INSERT INTO mood_room_messages (room_id, user_id, message, is_game_action) 
       VALUES ($1, $2, $3, true)`,
      [roomId, userId, `🎲 ${action_type.toUpperCase()}: ${content}`]
    );
    
    const participants = await pool.query(
      "SELECT user_id FROM mood_room_participants WHERE room_id = $1",
      [roomId]
    );
    const currentIndex = participants.rows.findIndex(p => p.user_id === userId);
    const nextPlayer = participants.rows[(currentIndex + 1) % participants.rows.length].user_id;
    await pool.query(
      "UPDATE mood_room_games SET current_player_id = $1, last_action_at = NOW() WHERE room_id = $2",
      [nextPlayer, roomId]
    );
    
    res.json({ success: true, next_player_id: nextPlayer, content });
  } catch (error) {
    console.error("Game action error:", error);
    res.status(500).json({ error: error.message });
  }
};