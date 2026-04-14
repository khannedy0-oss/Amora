import bcrypt from "bcrypt";
import { query } from "../db.js";
import { signToken } from "../services/jwtService.js";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();
const normalizeUsername = (username) => String(username || "").trim().toLowerCase();
const validUserTypes = ["student", "local"];
const validPreferences = ["students_only", "locals_only", "anyone"];
const validSexes = ["male", "female", "other"];
const validEducationTypes = ["student", "non_student"];
const validPreferenceGender = ["male", "female", "other", "any"];
const validMoods = ["happy", "sad", "lonely", "chill", "focused", "excited"];
const selectUserFields = `id, full_name, username, email, user_type, preference, sex, education_type, university_name, occupation, age, height, skin_color, preference_gender, min_age, max_age, min_height, max_height, hobbies, preferred_hobbies, preferred_skin_color, personality_traits, preferred_personality_traits, personality_description, mood, story, story_created_at, bio, profile_pic, created_at`;
const aliasedUserFields = selectUserFields
  .split(",")
  .map((field) => `u.${field.trim()}`)
  .join(", ");

const parseJsonArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
};

const mapUserRow = (row) => {
  if (!row) return null;
  const {
    password,
    profile_pic,
    hobbies,
    interests,
    preference,
    preference_gender,
    personality_traits,
    preferred_personality_traits,
    preferred_hobbies,
    mood,
    story,
    story_created_at,
    preferred_skin_color,
    personality_description,
    ...rest
  } = row;
  const parsedHobbies = parseJsonArray(hobbies);
  const parsedInterests = Array.isArray(interests) ? interests : parsedHobbies;
  return {
    ...rest,
    profile_picture: profile_pic || null,
    profile_pic: profile_pic || null,
    hobbies: parsedHobbies,
    interests: parsedInterests,
    preference: preference || "any",
    relationship_preference: preference || "any",
    preference_gender: preference_gender || "any",
    personality_traits: parseJsonArray(personality_traits),
    preferred_personality_traits: parseJsonArray(preferred_personality_traits),
    preferred_hobbies: parseJsonArray(preferred_hobbies),
    preferred_skin_color: preferred_skin_color || null,
    personality_description: personality_description || null,
    mood: mood || null,
    story: story || null,
    story_created_at: story_created_at || null,
  };
};

const getUserProfileById = async (userId) => {
  const result = await query(
    `SELECT ${aliasedUserFields}, COALESCE(p.interests, u.hobbies, '[]') AS interests FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = $1`,
    [userId]
  );
  return mapUserRow(result.rows[0]);
};

// ----- Exported functions -----
export const register = async (req, res) => {
  try {
    const {
      fullName,
      username,
      email,
      password,
      userType,
      preference,
      sex,
      educationType,
      universityName,
      occupation,
    } = req.body;

    if (!fullName || !username || !email || !password || !userType || !preference || !sex || !educationType) {
      return res.status(400).json({ message: "Please provide all required registration fields" });
    }

    if (!validUserTypes.includes(userType)) {
      return res.status(400).json({ message: "Invalid user type" });
    }

    if (!validPreferences.includes(preference)) {
      return res.status(400).json({ message: "Invalid preference" });
    }

    if (!validSexes.includes(sex)) {
      return res.status(400).json({ message: "Invalid sex" });
    }

    if (!validEducationTypes.includes(educationType)) {
      return res.status(400).json({ message: "Invalid education type" });
    }

    if (educationType === "student" && !String(universityName || "").trim()) {
      return res.status(400).json({ message: "University or school name is required for student registration" });
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedUsername = normalizeUsername(username);

    const existing = await query(
      "SELECT id FROM users WHERE email = $1 OR username = $2",
      [normalizedEmail, normalizedUsername]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ message: "Email or username already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await query(
      `INSERT INTO users (full_name, username, email, password, user_type, preference, sex, education_type, university_name, occupation, preference_gender, hobbies, preferred_hobbies, preferred_skin_color, personality_traits, preferred_personality_traits, personality_description, mood, story, story_created_at, bio, profile_pic)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'any', '[]', '[]', NULL, '[]', '[]', NULL, NULL, NULL, NULL, '', '')
       RETURNING ${selectUserFields}`,
      [
        fullName.trim(),
        normalizedUsername,
        normalizedEmail,
        hashedPassword,
        userType,
        preference,
        sex,
        educationType,
        educationType === "student" ? universityName.trim() : null,
        educationType === "non_student" ? (occupation || null) : null,
      ]
    );

    const user = mapUserRow(result.rows[0]);
    const token = signToken({ id: user.id, email: user.email });

    return res.status(201).json({ token, profile: user });
  } catch (error) {
    const safeBody = { ...req.body };
    delete safeBody.password;
    delete safeBody.confirmPassword;

    console.error("Register error", {
      route: "/auth/register",
      body: safeBody,
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res.status(500).json({ message: "Server error during registration" });
  }
};

/**
 * Search for users by name or username (excludes current user)
 */
export const searchUsers = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const { q } = req.query;

    if (!q || q.trim().length < 2) {
      return res.json({ users: [] });
    }

    const searchTerm = `%${q.trim()}%`;
    const result = await query(
      `SELECT id, full_name, username, profile_pic
       FROM users
       WHERE id != $1
         AND (full_name ILIKE $2 OR username ILIKE $2)
       ORDER BY full_name
       LIMIT 20`,
      [currentUserId, searchTerm]
    );

    res.json({ users: result.rows });
  } catch (error) {
    console.error("Search users error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ message: "Email/username and password are required" });
    }

    const normalizedIdentifier = normalizeEmail(identifier);
    const normalizedUsername = normalizeUsername(identifier);

    const result = await query(
      `SELECT ${selectUserFields}, password FROM users WHERE email = $1 OR username = $2`,
      [normalizedIdentifier, normalizedUsername]
    );

    const userRow = result.rows[0];
    if (!userRow) {
      return res.status(401).json({ message: "Invalid login credentials" });
    }

    const isValidPassword = await bcrypt.compare(password, userRow.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: "Invalid login credentials" });
    }

    const user = mapUserRow(userRow);
    const token = signToken({ id: user.id, email: user.email });

    return res.json({ token, profile: user });
  } catch (error) {
    console.error("Login error", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await getUserProfileById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "Profile not found" });
    }
    return res.json({ profile: user });
  } catch (error) {
    console.error("Get profile error", error);
    return res.status(500).json({ message: "Server error" });
  }
};

/**
 * Get any user's public profile by ID (used in chat avatars)
 */
export const getUserProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const result = await query(
      "SELECT id, full_name, username, profile_pic FROM users WHERE id = $1",
      [userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Get user profile error", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const {
      bio,
      profile_pic,
      age,
      height,
      skin_color,
      preference_gender,
      min_age,
      max_age,
      min_height,
      max_height,
      hobbies,
      preferred_hobbies,
      preferred_skin_color,
      personality_traits,
      preferred_personality_traits,
      personality_description,
      mood,
      story,
      story_created_at,
      sex,
      education_type,
      university_name,
      occupation,
      full_name,
      username,              // <-- added
    } = req.body;

    const updates = [];
    const values = [];

    // Helper to add update clause
    const addUpdate = (field, value) => {
      updates.push(`${field} = $${updates.length + 1}`);
      values.push(value);
    };

    if (full_name !== undefined) {
      const trimmedName = String(full_name).trim();
      if (trimmedName === "") {
        return res.status(400).json({ message: "Full name cannot be empty" });
      }
      addUpdate("full_name", trimmedName);
    }

    if (username !== undefined) {
      let newUsername = String(username).trim().toLowerCase();
      if (newUsername === "") {
        return res.status(400).json({ message: "Username cannot be empty" });
      }
      if (!/^[a-zA-Z0-9_]+$/.test(newUsername)) {
        return res.status(400).json({ message: "Username can only contain letters, numbers, and underscores" });
      }
      // Check if username is already taken by another user
      const existing = await query(
        "SELECT id FROM users WHERE username = $1 AND id != $2",
        [newUsername, req.user.id]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({ message: "Username already taken" });
      }
      addUpdate("username", newUsername);
    }

    if (sex !== undefined && validSexes.includes(sex)) addUpdate("sex", sex);
    if (education_type !== undefined && validEducationTypes.includes(education_type)) addUpdate("education_type", education_type);
    if (university_name !== undefined) addUpdate("university_name", String(university_name).trim() || null);
    if (occupation !== undefined) addUpdate("occupation", String(occupation).trim() || null);
    if (age !== undefined) addUpdate("age", Number(age));
    if (height !== undefined) addUpdate("height", Number(height));
    if (skin_color !== undefined) addUpdate("skin_color", skin_color ? String(skin_color).trim() : null);
    if (preference_gender !== undefined && validPreferenceGender.includes(preference_gender)) addUpdate("preference_gender", preference_gender);
    if (min_age !== undefined) addUpdate("min_age", Number(min_age));
    if (max_age !== undefined) addUpdate("max_age", Number(max_age));
    if (min_height !== undefined) addUpdate("min_height", Number(min_height));
    if (max_height !== undefined) addUpdate("max_height", Number(max_height));
    if (hobbies !== undefined) addUpdate("hobbies", JSON.stringify(Array.isArray(hobbies) ? hobbies : []));
    if (preferred_hobbies !== undefined) addUpdate("preferred_hobbies", JSON.stringify(Array.isArray(preferred_hobbies) ? preferred_hobbies : []));
    if (preferred_skin_color !== undefined) addUpdate("preferred_skin_color", preferred_skin_color ? String(preferred_skin_color).trim() : null);
    if (personality_traits !== undefined) addUpdate("personality_traits", JSON.stringify(Array.isArray(personality_traits) ? personality_traits : []));
    if (preferred_personality_traits !== undefined) addUpdate("preferred_personality_traits", JSON.stringify(Array.isArray(preferred_personality_traits) ? preferred_personality_traits : []));
    if (personality_description !== undefined) addUpdate("personality_description", String(personality_description).trim() || null);
    if (mood !== undefined) addUpdate("mood", String(mood).trim() || null);
    if (story !== undefined) addUpdate("story", String(story).trim() || null);
    if (story_created_at !== undefined) addUpdate("story_created_at", story_created_at ? new Date(story_created_at) : null);
    if (bio !== undefined) addUpdate("bio", String(bio).trim());
    if (profile_pic !== undefined) addUpdate("profile_pic", profile_pic || null);

    if (updates.length === 0) {
      return res.status(400).json({ message: "No profile fields provided" });
    }

    const queryText = `UPDATE users SET ${updates.join(", ")} WHERE id = $${updates.length + 1}`;
    values.push(req.user.id);
    await query(queryText, values);

    const user = await getUserProfileById(req.user.id);
    return res.json({ profile: user });
  } catch (error) {
    console.error("Update profile error", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export const uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No image uploaded" });
    }

    const profilePictureUrl = `/uploads/${req.file.filename}`;
    await query(`UPDATE users SET profile_pic = $1 WHERE id = $2`, [profilePictureUrl, req.user.id]);

    const user = await getUserProfileById(req.user.id);
    return res.json({ profile: user });
  } catch (error) {
    console.error("Upload profile picture error", error);
    return res.status(500).json({ message: "Server error" });
  }
};