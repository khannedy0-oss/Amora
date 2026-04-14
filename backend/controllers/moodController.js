// backend/controllers/moodController.js
import { pool } from "../db.js";

// Valid mood values
const VALID_MOODS = [
  'happy', 'excited', 'chill', 'romantic', 
  'adventurous', 'studious', 'lonely', 'social', 
  'energetic', 'tired'
];

// Get user's mood
export const getMood = async (req, res) => {
  try {
    const userId = req.user.id;
    const db = req.db || pool;
    
    console.log('📖 Getting mood for user:', userId);
    
    // First try to get from moods table
    let result = await db.query(
      'SELECT mood, updated_at FROM moods WHERE user_id = $1',
      [userId]
    );
    
    // If not found in moods table, try user_moods table
    if (result.rows.length === 0) {
      const altResult = await db.query(
        'SELECT mood, created_at as updated_at FROM user_moods WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
        [userId]
      );
      if (altResult.rows.length > 0) {
        result = altResult;
      }
    }
    
    console.log('📖 Mood found:', result.rows[0] || null);
    
    res.json({ 
      mood: result.rows[0] || null,
      success: true 
    });
  } catch (error) {
    console.error('Get mood error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Set/update user's mood
export const setMood = async (req, res) => {
  try {
    const userId = req.user.id;
    let { mood } = req.body;
    const db = req.db || pool;
    
    console.log('💾 Received mood request:', { userId, mood });
    
    if (!mood) {
      return res.status(400).json({ error: 'Mood is required' });
    }
    
    // Clean and normalize mood
    let cleanedMood = mood.toLowerCase().trim();
    cleanedMood = cleanedMood.replace(/_/g, ' ');
    
    // Map common variations
    const moodMap = {
      'happy': 'happy', 'joyful': 'happy',
      'excited': 'excited', 'pumped': 'excited',
      'chill': 'chill', 'relaxed': 'chill', 'calm': 'chill',
      'romantic': 'romantic', 'loving': 'romantic',
      'adventurous': 'adventurous', 'brave': 'adventurous',
      'studious': 'studious', 'focused': 'studious',
      'lonely': 'lonely', 'alone': 'lonely',
      'social': 'social', 'friendly': 'social',
      'energetic': 'energetic', 'hyper': 'energetic',
      'tired': 'tired', 'sleepy': 'tired'
    };
    
    let finalMood = moodMap[cleanedMood] || cleanedMood;
    
    // Validate mood
    if (!VALID_MOODS.includes(finalMood)) {
      console.log(`⚠️ Unknown mood "${mood}", defaulting to "chill"`);
      finalMood = 'chill';
    }
    
    console.log(`💾 Saving mood: "${mood}" -> "${finalMood}"`);
    
    // Ensure moods table exists
    await db.query(`
      CREATE TABLE IF NOT EXISTS moods (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        mood VARCHAR(50) NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id)
      )
    `);
    
    // Save to moods table with upsert
    const result = await db.query(`
      INSERT INTO moods (user_id, mood, updated_at) 
      VALUES ($1, $2, NOW())
      ON CONFLICT (user_id) 
      DO UPDATE SET mood = $2, updated_at = NOW()
      RETURNING *
    `, [userId, finalMood]);
    
    console.log('💾 Mood saved to moods table:', result.rows[0]);
    
    // Also save to user_moods table for history
    try {
      await db.query(`
        INSERT INTO user_moods (user_id, mood, created_at) 
        VALUES ($1, $2, NOW())
      `, [userId, finalMood]);
      console.log('💾 Also saved to user_moods table');
    } catch (err) {
      console.log('Note: user_moods table may not exist');
    }
    
    // Return the saved mood
    res.json({ 
      success: true, 
      mood: result.rows[0],
      message: `Mood set to ${finalMood}`
    });
  } catch (error) {
    console.error('Set mood error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete mood
export const deleteMood = async (req, res) => {
  try {
    const userId = req.user.id;
    const db = req.db || pool;
    
    const result = await db.query(
      'DELETE FROM moods WHERE user_id = $1 RETURNING *',
      [userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No mood found' });
    }
    
    res.json({ success: true, message: 'Mood deleted' });
  } catch (error) {
    console.error('Delete mood error:', error);
    res.status(500).json({ error: error.message });
  }
};