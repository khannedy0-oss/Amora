// backend/db-init.js
import { query, pool } from "./db.js";

export const ensureDatabase = async () => {
  console.log("🗄️ Initializing database...");

  // Create users table
  await query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password TEXT NOT NULL,
    user_type VARCHAR(50) NOT NULL,
    preference VARCHAR(50) NOT NULL,
    sex VARCHAR(20) NOT NULL DEFAULT 'other',
    education_type VARCHAR(50) NOT NULL DEFAULT 'student',
    university_name TEXT,
    occupation TEXT,
    age INTEGER,
    height INTEGER,
    skin_color VARCHAR(50),
    preference_gender VARCHAR(20) NOT NULL DEFAULT 'any',
    min_age INTEGER,
    max_age INTEGER,
    min_height INTEGER,
    max_height INTEGER,
    hobbies JSONB DEFAULT '[]',
    bio TEXT DEFAULT '',
    profile_pic TEXT DEFAULT '',
    is_vip BOOLEAN DEFAULT FALSE,
    profile_picture TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );`);

  // Create profiles table
  await query(`CREATE TABLE IF NOT EXISTS profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    interests JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );`);

  // Create user_locations table
  await query(`CREATE TABLE IF NOT EXISTS user_locations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id)
  );`);

  // Create matches table
  await query(`CREATE TABLE IF NOT EXISTS matches (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    matched_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    compatibility_score INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'accepted',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, matched_user_id)
  );`);

  // Create moods table
  await query(`CREATE TABLE IF NOT EXISTS moods (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    mood VARCHAR(100) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
  );`);

  // Create user_moods table
  await query(`CREATE TABLE IF NOT EXISTS user_moods (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    mood VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );`);

  // Create stories table with all required columns
  await query(`CREATE TABLE IF NOT EXISTS stories (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    content TEXT,
    media_url TEXT,
    media_type VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours')
  );`);

  // ============================================
  // ADD MISSING COLUMNS TO STORIES TABLE
  // ============================================
  console.log("📸 Checking stories table columns...");
  
  const storiesColumns = [
    "media_url TEXT",
    "media_type VARCHAR(10)",
    "expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours')"
  ];

  for (const column of storiesColumns) {
    const columnName = column.split(" ")[0];
    try {
      await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS ${column}`);
      console.log(`✅ Stories column ${columnName} added or already exists`);
    } catch (error) {
      console.log(`⚠️ Could not add column ${columnName} to stories:`, error.message);
    }
  }

  // Update existing stories to have expires_at if null
  try {
    await query(`UPDATE stories SET expires_at = created_at + INTERVAL '24 hours' WHERE expires_at IS NULL`);
    console.log(`✅ Updated existing stories with expires_at`);
  } catch (error) {
    console.log(`⚠️ Could not update expires_at:`, error.message);
  }

  // ============================================
  // CREATE CHAT TABLES
  // ============================================
  
  // Chat requests table
  await query(`CREATE TABLE IF NOT EXISTS chat_requests (
    id SERIAL PRIMARY KEY,
    sender_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(sender_id, receiver_id)
  );`);

  // Conversations table
  await query(`CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    user1_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    user2_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    last_message TEXT,
    last_message_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user1_id, user2_id)
  );`);

  // Messages table
  await query(`CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    status VARCHAR(20) DEFAULT 'sent',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );`);

  // ============================================
  // CREATE EVENTS TABLE
  // ============================================
  await query(`CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    location VARCHAR(255) NOT NULL,
    event_date TIMESTAMP NOT NULL,
    created_by INTEGER REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );`);

  // Insert sample events
  try {
    const eventCheck = await query(`SELECT COUNT(*) FROM events`);
    if (parseInt(eventCheck.rows[0].count) === 0) {
      await query(`
        INSERT INTO events (title, description, location, event_date, created_by) VALUES
        ('Campus Match Meetup', 'Come and meet new friends on campus! Games, music, and fun activities.', 'University Hall, Room 101', NOW() + INTERVAL '3 days', 1),
        ('Study Group Session', 'Join our weekly study group for all subjects. Bring your books and questions!', 'Library, 2nd Floor', NOW() + INTERVAL '1 day', 1),
        ('Sports Day', 'Football, basketball, and volleyball tournament. All are welcome!', 'University Sports Complex', NOW() + INTERVAL '5 days', 1),
        ('Movie Night', 'Watch the latest movies with your campus friends. Free popcorn!', 'Student Center Auditorium', NOW() + INTERVAL '2 days', 1),
        ('Career Fair 2026', 'Meet employers and learn about job opportunities.', 'Convention Center', NOW() + INTERVAL '7 days', 1)
      `);
      console.log("✅ Sample events inserted");
    }
  } catch (error) {
    console.log("⚠️ Could not insert sample events:", error.message);
  }

  // ============================================
  // ADD MISSING COLUMNS TO USERS TABLE
  // ============================================
  console.log("👤 Checking users table columns...");
  
  const extraColumns = [
    "sex VARCHAR(20) NOT NULL DEFAULT 'other'",
    "education_type VARCHAR(50) NOT NULL DEFAULT 'student'",
    "university_name TEXT",
    "occupation TEXT",
    "age INTEGER",
    "height INTEGER",
    "skin_color VARCHAR(50)",
    "preference_gender VARCHAR(20) NOT NULL DEFAULT 'any'",
    "min_age INTEGER",
    "max_age INTEGER",
    "min_height INTEGER",
    "max_height INTEGER",
    "hobbies JSONB DEFAULT '[]'",
    "preferred_hobbies JSONB DEFAULT '[]'",
    "preferred_skin_color VARCHAR(50)",
    "personality_traits JSONB DEFAULT '[]'",
    "preferred_personality_traits JSONB DEFAULT '[]'",
    "personality_description TEXT",
    "mood VARCHAR(100)",
    "story TEXT",
    "story_created_at TIMESTAMP",
    "is_vip BOOLEAN DEFAULT FALSE",
    "profile_picture TEXT"
  ];

  for (const column of extraColumns) {
    const columnName = column.split(" ")[0];
    try {
      await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${column}`);
      console.log(`✅ Users column ${columnName} added or already exists`);
    } catch (error) {
      console.log(`⚠️ Could not add column ${columnName} to users:`, error.message);
    }
  }

  // ============================================
  // CREATE INDEXES FOR BETTER PERFORMANCE
  // ============================================
  console.log("📊 Creating indexes...");
  
  // Chat indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_chat_requests_sender ON chat_requests(sender_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_chat_requests_receiver ON chat_requests(receiver_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_chat_requests_status ON chat_requests(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_conversations_users ON conversations(user1_id, user2_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_conversations_last_message_time ON conversations(last_message_time);`);
  
  // Story indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_stories_user_id ON stories(user_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_stories_created_at ON stories(created_at);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_stories_expires_at ON stories(expires_at);`);
  
  // Mood indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_moods_user_id ON moods(user_id);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_moods_updated_at ON moods(updated_at);`);
  
  // Events indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_events_event_date ON events(event_date);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);`);
  
  // User indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_users_user_type ON users(user_type);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_users_is_vip ON users(is_vip);`);

  console.log("✅ Database initialization complete");
};

export { pool };