import { query } from "../db.js";

const parseJsonArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
};

const hasAnyOverlap = (listA, listB) => {
  const a = parseJsonArray(listA);
  const b = parseJsonArray(listB);
  return a.some((item) => b.includes(item));
};

const sanitizeProfile = (row) => ({
  user_id: row.id,
  full_name: row.full_name,
  username: row.username,
  sex: row.sex,
  age: row.age,
  height: row.height,
  preference_gender: row.preference_gender,
  min_age: row.min_age,
  max_age: row.max_age,
  min_height: row.min_height,
  max_height: row.max_height,
  hobbies: Array.isArray(row.hobbies) ? row.hobbies : parseJsonArray(row.hobbies),
  preferred_hobbies: Array.isArray(row.preferred_hobbies) ? row.preferred_hobbies : parseJsonArray(row.preferred_hobbies),
});

const areMutualPreferencesMet = (base, candidate) => {
  if (base.preference_gender !== "any" && candidate.sex !== base.preference_gender) return false;
  if (candidate.preference_gender !== "any" && base.sex !== candidate.preference_gender) return false;
  if (base.min_age && base.max_age && candidate.age && (candidate.age < base.min_age || candidate.age > base.max_age)) return false;
  if (candidate.min_age && candidate.max_age && base.age && (base.age < candidate.min_age || base.age > candidate.max_age)) return false;
  if (base.min_height && base.max_height && candidate.height && (candidate.height < base.min_height || candidate.height > base.max_height)) return false;
  if (candidate.min_height && candidate.max_height && base.height && (base.height < candidate.min_height || base.height > candidate.max_height)) return false;
  if (base.preferred_hobbies && base.preferred_hobbies.length > 0 && !hasAnyOverlap(base.preferred_hobbies, candidate.hobbies || [])) return false;
  if (candidate.preferred_hobbies && candidate.preferred_hobbies.length > 0 && !hasAnyOverlap(candidate.preferred_hobbies, base.hobbies || [])) return false;
  return true;
};

export const createStory = async (req, res) => {
  try {
    const { content, media_url, expires_at } = req.body;
    if (!content || !String(content).trim()) {
      return res.status(400).json({ message: "Story content is required" });
    }

    const expiresAt = expires_at ? new Date(expires_at) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    if (isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
      return res.status(400).json({ message: "Please provide a valid expiration time" });
    }

    const { rows } = await query(
      `INSERT INTO stories (user_id, content, media_url, expires_at)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, content, media_url, created_at, expires_at`,
      [req.user.id, String(content).trim(), media_url ? String(media_url).trim() : null, expiresAt]
    );

    return res.status(201).json({ story: rows[0] });
  } catch (error) {
    console.error("Create story error", error);
    return res.status(500).json({ message: "Failed to create story" });
  }
};

export const getStoryFeed = async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows: userRows } = await query(
      `SELECT id, sex, age, height, preference_gender, min_age, max_age, min_height, max_height,
              COALESCE(hobbies, '[]') AS hobbies, COALESCE(preferred_hobbies, '[]') AS preferred_hobbies
       FROM users WHERE id = $1`,
      [userId]
    );
    const baseUser = userRows[0];
    if (!baseUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const baseProfile = sanitizeProfile(baseUser);

    const { rows } = await query(
      `SELECT s.id, s.user_id, s.content, s.media_url, s.created_at, s.expires_at,
              u.full_name, u.username, u.profile_pic, u.sex, u.age, u.height, u.preference_gender,
              u.min_age, u.max_age, u.min_height, u.max_height,
              COALESCE(u.hobbies, '[]') AS hobbies, COALESCE(u.preferred_hobbies, '[]') AS preferred_hobbies
       FROM stories s
       JOIN users u ON u.id = s.user_id
       WHERE s.expires_at > NOW() AND s.user_id != $1
       ORDER BY s.created_at DESC
       LIMIT 20`,
      [userId]
    );

    const feed = rows
      .map((row) => {
        const candidate = sanitizeProfile(row);
        return {
          story_id: row.id,
          user_id: row.user_id,
          full_name: row.full_name,
          username: row.username,
          profile_pic: row.profile_pic || null,
          content: row.content || "",
          media_url: row.media_url || null,
          created_at: row.created_at,
          expires_at: row.expires_at,
          mutual_match: areMutualPreferencesMet(baseProfile, candidate),
        };
      })
      .filter((item) => item.mutual_match)
      .slice(0, 12);

    return res.json({ stories: feed });
  } catch (error) {
    console.error("Fetch story feed error", error);
    return res.status(500).json({ message: "Failed to load story feed" });
  }
};
