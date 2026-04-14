import { query } from "../db.js";

const getDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const p = Math.PI / 180;
  const a = 0.5 - Math.cos((lat2 - lat1) * p) / 2 +
    Math.cos(lat1 * p) * Math.cos(lat2 * p) * (1 - Math.cos((lon2 - lon1) * p)) / 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(a)));
};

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

const computeCompatibility = (base, candidate) => {
  let score = 0;
  if (base.preference_gender === "any" || candidate.sex === base.preference_gender) score += 20;
  if (candidate.preference_gender === "any" || candidate.preference_gender === base.sex) score += 20;
  if (candidate.education_type === base.education_type) score += 10;

  if (base.min_age && base.max_age && candidate.age) {
    if (candidate.age >= base.min_age && candidate.age <= base.max_age) score += 10;
  }
  if (candidate.min_age && candidate.max_age && base.age) {
    if (base.age >= candidate.min_age && base.age <= candidate.max_age) score += 10;
  }

  if (base.min_height && base.max_height && candidate.height) {
    if (candidate.height >= base.min_height && candidate.height <= base.max_height) score += 8;
  }
  if (candidate.min_height && candidate.max_height && base.height) {
    if (base.height >= candidate.min_height && base.height <= candidate.max_height) score += 8;
  }

  if (base.preferred_skin_color && candidate.skin_color === base.preferred_skin_color) score += 8;
  if (candidate.preferred_skin_color && base.skin_color === candidate.preferred_skin_color) score += 8;

  const sharedHobbies = (base.hobbies || []).filter((item) => (candidate.hobbies || []).includes(item));
  score += Math.min(sharedHobbies.length * 8, 24);

  if (hasAnyOverlap(base.preferred_hobbies || [], candidate.hobbies || [])) score += 15;
  if (hasAnyOverlap(candidate.preferred_hobbies || [], base.hobbies || [])) score += 15;

  if (hasAnyOverlap(base.preferred_personality_traits || [], candidate.personality_traits || [])) score += 10;
  if (hasAnyOverlap(candidate.preferred_personality_traits || [], base.personality_traits || [])) score += 10;

  if (base.mood && candidate.mood && base.mood === candidate.mood) score += 5;

  const distanceBonus = candidate.approximate_distance <= 200 ? 12 : candidate.approximate_distance <= 500 ? 6 : 0;
  score += distanceBonus;

  return Math.min(100, Math.max(0, score));
};

const areMutualPreferencesMet = (base, candidate) => {
  if (base.preference_gender !== "any" && candidate.sex !== base.preference_gender) return false;
  if (candidate.preference_gender !== "any" && base.sex !== candidate.preference_gender) return false;
  if (base.min_age && base.max_age && candidate.age && (candidate.age < base.min_age || candidate.age > base.max_age)) return false;
  if (candidate.min_age && candidate.max_age && base.age && (base.age < candidate.min_age || base.age > candidate.max_age)) return false;
  if (base.min_height && base.max_height && candidate.height && (candidate.height < base.min_height || candidate.height > base.max_height)) return false;
  if (candidate.min_height && candidate.max_height && base.height && (base.height < candidate.min_height || base.height > candidate.max_height)) return false;
  if (base.preferred_skin_color && candidate.skin_color && candidate.skin_color !== base.preferred_skin_color) return false;
  if (candidate.preferred_skin_color && base.skin_color && base.skin_color !== candidate.preferred_skin_color) return false;
  if (base.preferred_hobbies && base.preferred_hobbies.length > 0 && !hasAnyOverlap(base.preferred_hobbies, candidate.hobbies || [])) return false;
  if (candidate.preferred_hobbies && candidate.preferred_hobbies.length > 0 && !hasAnyOverlap(candidate.preferred_hobbies, base.hobbies || [])) return false;
  if (base.preferred_personality_traits && base.preferred_personality_traits.length > 0 && !hasAnyOverlap(base.preferred_personality_traits, candidate.personality_traits || [])) return false;
  if (candidate.preferred_personality_traits && candidate.preferred_personality_traits.length > 0 && !hasAnyOverlap(candidate.preferred_personality_traits, base.personality_traits || [])) return false;
  return true;
};

export const findMatches = async (req, res) => {
  try {
    const userId = req.user.id;
    const { rows: baseRows } = await query(
      `SELECT u.id, u.full_name, u.username, u.user_type, u.preference, u.sex, u.education_type, u.age, u.height, u.skin_color, u.preference_gender, u.min_age, u.max_age, u.min_height, u.max_height, COALESCE(u.hobbies, '[]') AS hobbies, COALESCE(u.preferred_hobbies, '[]') AS preferred_hobbies, u.preferred_skin_color, COALESCE(u.personality_traits, '[]') AS personality_traits, COALESCE(u.preferred_personality_traits, '[]') AS preferred_personality_traits, u.personality_description, u.mood, ul.latitude, ul.longitude
       FROM users u
       LEFT JOIN user_locations ul ON ul.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );

    const base = baseRows[0];
    if (!base) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const latitude = base.latitude;
    const longitude = base.longitude;

    const { rows } = await query(
      `SELECT u.id AS user_id, u.full_name, u.username, u.user_type, u.preference, u.sex, u.education_type, u.age, u.height, u.skin_color, u.preference_gender, u.min_age, u.max_age, u.min_height, u.max_height, COALESCE(u.hobbies, '[]') AS hobbies, COALESCE(u.preferred_hobbies, '[]') AS preferred_hobbies, u.preferred_skin_color, COALESCE(u.personality_traits, '[]') AS personality_traits, COALESCE(u.preferred_personality_traits, '[]') AS preferred_personality_traits, u.personality_description, u.mood, ul.latitude, ul.longitude
       FROM users u
       LEFT JOIN user_locations ul ON ul.user_id = u.id
       WHERE u.id != $1`,
      [userId]
    );

    const candidates = rows
      .map((row) => {
        const hobbies = Array.isArray(row.hobbies) ? row.hobbies : JSON.parse(row.hobbies || "[]");
        const personalityTraits = Array.isArray(row.personality_traits) ? row.personality_traits : JSON.parse(row.personality_traits || "[]");
        const sharedTraits = [
          ...(base.hobbies || []).filter((item) => hobbies.includes(item)),
          ...(base.personality_traits || []).filter((item) => personalityTraits.includes(item)),
        ];

        return {
          user_id: row.user_id,
          full_name: row.full_name,
          username: row.username,
          user_type: row.user_type,
          preference: row.preference,
          sex: row.sex,
          education_type: row.education_type,
          age: row.age,
          height: row.height,
          skin_color: row.skin_color,
          preference_gender: row.preference_gender,
          min_age: row.min_age,
          max_age: row.max_age,
          min_height: row.min_height,
          max_height: row.max_height,
          hobbies,
          preferred_hobbies: Array.isArray(row.preferred_hobbies) ? row.preferred_hobbies : JSON.parse(row.preferred_hobbies || "[]"),
          preferred_skin_color: row.preferred_skin_color || null,
          personality_traits: personalityTraits,
          preferred_personality_traits: Array.isArray(row.preferred_personality_traits) ? row.preferred_personality_traits : JSON.parse(row.preferred_personality_traits || "[]"),
          personality_description: row.personality_description || null,
          mood: row.mood || null,
          current_mood: row.mood || null,
          shared_traits: Array.from(new Set(sharedTraits)),
          approximate_distance: latitude && longitude && row.latitude && row.longitude
            ? getDistanceMeters(latitude, longitude, parseFloat(row.latitude), parseFloat(row.longitude))
            : 9999,
        };
      })
      .filter((item) => areMutualPreferencesMet(base, item))
      .map((item) => ({
        ...item,
        compatibility: computeCompatibility(base, item),
      }))
      .sort((a, b) => b.compatibility - a.compatibility)
      .slice(0, 10);

    for (const candidate of candidates) {
      await query(
        `INSERT INTO matches (user_id, matched_user_id, compatibility_score, status)
         VALUES ($1, $2, $3, 'accepted')
         ON CONFLICT (user_id, matched_user_id) DO UPDATE SET compatibility_score = EXCLUDED.compatibility_score, status = 'accepted', created_at = CURRENT_TIMESTAMP`,
        [userId, candidate.user_id, candidate.compatibility]
      );
    }

    return res.json({ matches: candidates });
  } catch (error) {
    console.error("Match find error", error);
    return res.status(500).json({ message: "Failed to find matches" });
  }
};
