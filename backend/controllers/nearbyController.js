// backend/controllers/nearbyController.js
import { pool } from "../db.js";

export const handleNearby = async (req, res) => {
  try {
    const userId = req.user.id;
    const { latitude, longitude } = req.body;
    
    console.log("📍 Getting nearby users for:", userId);
    console.log("📍 Location:", latitude, longitude);
    
    if (!latitude || !longitude) {
      return res.status(400).json({ error: "Location is required" });
    }
    
    // Update or insert user location
    await pool.query(`
      INSERT INTO user_locations (user_id, latitude, longitude, updated_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (user_id) 
      DO UPDATE SET latitude = $2, longitude = $3, updated_at = NOW()
    `, [userId, latitude, longitude]);
    
    // Get nearby users (excluding self)
    const result = await pool.query(`
      SELECT 
        u.id,
        u.full_name,
        u.username,
        u.age,
        u.user_type,
        u.profile_pic,
        COALESCE(u.is_vip, false) as is_vip,
        ul.latitude,
        ul.longitude,
        (
          6371 * acos(
            cos(radians($1)) * cos(radians(ul.latitude)) *
            cos(radians(ul.longitude) - radians($2)) +
            sin(radians($1)) * sin(radians(ul.latitude))
          )
        ) as distance_km
      FROM users u
      JOIN user_locations ul ON u.id = ul.user_id
      WHERE u.id != $3
        AND ul.updated_at > NOW() - INTERVAL '1 hour'
      ORDER BY distance_km ASC
      LIMIT 50
    `, [latitude, longitude, userId]);
    
    const nearbyUsers = result.rows.map(user => ({
      ...user,
      distance_km: Math.round(user.distance_km * 10) / 10,
      is_vip: user.is_vip || false
    }));
    
    console.log(`📍 Found ${nearbyUsers.length} nearby users`);
    
    res.json({ nearby: nearbyUsers });
  } catch (error) {
    console.error("❌ Nearby error:", error);
    res.status(500).json({ error: error.message });
  }
};