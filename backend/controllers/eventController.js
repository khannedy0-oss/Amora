// backend/controllers/eventController.js
import { pool } from "../db.js";

// Get all events
export const listEvents = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        e.*,
        u.full_name as creator_name
      FROM events e
      JOIN users u ON e.created_by = u.id
      WHERE e.event_date >= NOW()
      ORDER BY e.event_date ASC
    `);
    
    res.json({ events: result.rows });
  } catch (error) {
    console.error("List events error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get single event
export const getEvent = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(`
      SELECT 
        e.*,
        u.full_name as creator_name
      FROM events e
      JOIN users u ON e.created_by = u.id
      WHERE e.id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    res.json({ event: result.rows[0] });
  } catch (error) {
    console.error("Get event error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Create new event
export const createEvent = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, description, location, event_date } = req.body;
    
    if (!title || !location || !event_date) {
      return res.status(400).json({ error: "Title, location, and event date are required" });
    }
    
    const result = await pool.query(`
      INSERT INTO events (title, description, location, event_date, created_by)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [title, description, location, event_date, userId]);
    
    res.json({ event: result.rows[0] });
  } catch (error) {
    console.error("Create event error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Update event
export const updateEvent = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { title, description, location, event_date } = req.body;
    
    // Check if user owns the event
    const check = await pool.query(
      "SELECT * FROM events WHERE id = $1 AND created_by = $2",
      [id, userId]
    );
    
    if (check.rows.length === 0) {
      return res.status(403).json({ error: "You don't have permission to update this event" });
    }
    
    const result = await pool.query(`
      UPDATE events 
      SET title = COALESCE($1, title),
          description = COALESCE($2, description),
          location = COALESCE($3, location),
          event_date = COALESCE($4, event_date),
          updated_at = NOW()
      WHERE id = $5
      RETURNING *
    `, [title, description, location, event_date, id]);
    
    res.json({ event: result.rows[0] });
  } catch (error) {
    console.error("Update event error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Delete event
export const deleteEvent = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    
    const result = await pool.query(
      "DELETE FROM events WHERE id = $1 AND created_by = $2 RETURNING *",
      [id, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Event not found or you don't have permission" });
    }
    
    res.json({ message: "Event deleted successfully" });
  } catch (error) {
    console.error("Delete event error:", error);
    res.status(500).json({ error: error.message });
  }
};