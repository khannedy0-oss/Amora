import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, isBackendNetworkError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface Profile {
  id: string;
  full_name: string;
  username: string;
  email: string;
  age?: number;
  height?: number;
  min_age?: number;
  max_age?: number;
  min_height?: number;
  max_height?: number;
  preferred_skin_color?: string;
  preference_gender?: string;
  hobbies?: string[];
  interests?: string[];
  [key: string]: any; // For other properties
}

const genderOptions = [
  { value: "any", label: "Any" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const skinColorOptions = [
  { value: "", label: "Any" },
  { value: "fair", label: "Fair" },
  { value: "medium", label: "Medium" },
  { value: "dark", label: "Dark" },
  { value: "brown", label: "Brown" },
  { value: "black", label: "Black" },
];

const hobbySuggestions = [
  "Music", "Sports", "Reading", "Traveling", "Gaming", "Cooking", 
  "Photography", "Art", "Fitness", "Movies", "Nature", "Technology", 
  "Fashion", "Dancing", "Swimming", "Hiking", "Yoga", "Meditation",
  "Writing", "Painting", "Singing", "Dancing", "Chess", "Volunteering"
];

const PreferencesPage = () => {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [minAge, setMinAge] = useState(18);
  const [maxAge, setMaxAge] = useState(30);
  const [minHeight, setMinHeight] = useState(150);
  const [maxHeight, setMaxHeight] = useState(190);
  const [skinColor, setSkinColor] = useState("");
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [hobbyInput, setHobbyInput] = useState("");
  const [preferenceGender, setPreferenceGender] = useState("any");
  const [age, setAge] = useState(18);
  const [height, setHeight] = useState(170);
  const [showHobbySuggestions, setShowHobbySuggestions] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (profile) {
      // Safely access profile properties with fallbacks
      const profileData = profile as Profile;
      setMinAge(profileData.min_age || 18);
      setMaxAge(profileData.max_age || 30);
      setMinHeight(profileData.min_height || 150);
      setMaxHeight(profileData.max_height || 190);
      setSkinColor(profileData.preferred_skin_color || "");
      setHobbies(profileData.hobbies || profileData.interests || []);
      setPreferenceGender(profileData.preference_gender || "any");
      setAge(profileData.age || 18);
      setHeight(profileData.height || 170);
    }
  }, [profile]);

  const validate = () => {
    const e: Record<string, string> = {};
    
    if (age < 18 || age > 100) {
      e.age = "Please enter a valid age between 18 and 100";
    }
    
    if (height < 100 || height > 250) {
      e.height = "Please enter a valid height between 100cm and 250cm";
    }
    
    if (minAge < 18 || minAge > 100) {
      e.minAge = "Minimum age must be between 18 and 100";
    }
    
    if (maxAge < minAge) {
      e.ageRange = "Maximum age must be greater than minimum age";
    }
    
    if (maxAge > 100) {
      e.maxAge = "Maximum age cannot exceed 100";
    }
    
    if (minHeight < 100 || minHeight > 250) {
      e.minHeight = "Minimum height must be between 100cm and 250cm";
    }
    
    if (maxHeight < minHeight) {
      e.heightRange = "Maximum height must be greater than minimum height";
    }
    
    if (maxHeight > 250) {
      e.maxHeight = "Maximum height cannot exceed 250cm";
    }
    
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const addHobby = () => {
    if (hobbyInput.trim() && !hobbies.includes(hobbyInput.trim())) {
      setHobbies([...hobbies, hobbyInput.trim()]);
      setHobbyInput("");
      setShowHobbySuggestions(false);
    }
  };

  const removeHobby = (hobby: string) => {
    setHobbies(hobbies.filter(h => h !== hobby));
  };

  const selectSuggestion = (suggestion: string) => {
    if (!hobbies.includes(suggestion)) {
      setHobbies([...hobbies, suggestion]);
    }
    setHobbyInput("");
    setShowHobbySuggestions(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addHobby();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    setLoading(true);

    try {
      const updateData = {
        age,
        height,
        preferred_skin_color: skinColor || null,
        hobbies: hobbies,
        preference_gender: preferenceGender,
        min_age: minAge,
        max_age: maxAge,
        min_height: minHeight,
        max_height: maxHeight,
      };
      
      console.log("📤 Saving preferences:", updateData);
      
      const response = await apiFetch("/profile/update", {
        method: "PUT",
        body: updateData,
      });
      
      console.log("📥 Update response:", response);
      
      await refreshProfile();
      toast.success("Preferences saved successfully!");
      navigate("/");
    } catch (error: any) {
      console.error("❌ Save preferences error:", error);
      if (isBackendNetworkError(error)) {
        toast.error("Network error. Please check your connection.");
      } else {
        toast.error(error.message || "Could not save preferences");
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredSuggestions = hobbySuggestions.filter(
    s => s.toLowerCase().includes(hobbyInput.toLowerCase()) && !hobbies.includes(s)
  );

  return (
    <div className="min-h-screen pb-24 bg-black">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-black/80 backdrop-blur-md border-b border-red-500/20 px-5 py-4">
        <h1 className="text-xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
          Preferences
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Complete your profile to find better matches
        </p>
      </div>

      <div className="px-4 pt-5 pb-8 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Your Age */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Your Age
            </label>
            <input
              type="number"
              value={age}
              min={18}
              max={100}
              onChange={(e) => setAge(Number(e.target.value))}
              className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
            />
            {errors.age && <p className="text-xs text-red-400 mt-1">{errors.age}</p>}
          </div>

          {/* Your Height */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Your Height (cm)
            </label>
            <input
              type="number"
              value={height}
              min={100}
              max={250}
              onChange={(e) => setHeight(Number(e.target.value))}
              className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
            />
            {errors.height && <p className="text-xs text-red-400 mt-1">{errors.height}</p>}
          </div>

          {/* Skin Color Preference */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Preferred Skin Color
            </label>
            <select
              value={skinColor}
              onChange={(e) => setSkinColor(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
            >
              {skinColorOptions.map(option => (
                <option key={option.value} value={option.value} className="bg-black">
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Hobbies / Interests */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Hobbies & Interests
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={hobbyInput}
                  onChange={(e) => {
                    setHobbyInput(e.target.value);
                    setShowHobbySuggestions(true);
                  }}
                  onFocus={() => setShowHobbySuggestions(true)}
                  onKeyPress={handleKeyPress}
                  placeholder="Add a hobby..."
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
                {showHobbySuggestions && filteredSuggestions.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-black border border-white/20 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                    {filteredSuggestions.slice(0, 8).map(suggestion => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => selectSuggestion(suggestion)}
                        className="w-full px-4 py-2 text-left text-sm text-white hover:bg-white/10 transition"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={addHobby}
                className="px-4 h-12 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-medium hover:scale-105 transition"
              >
                Add
              </button>
            </div>
            
            {/* Hobbies tags */}
            {hobbies.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {hobbies.map((hobby) => (
                  <span
                    key={hobby}
                    className="px-3 py-1.5 rounded-full bg-white/10 text-white text-xs flex items-center gap-2"
                  >
                    {hobby}
                    <button
                      type="button"
                      onClick={() => removeHobby(hobby)}
                      className="text-gray-400 hover:text-red-400 transition"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[10px] text-gray-500 mt-2">
              Add your hobbies and interests to find better matches
            </p>
          </div>

          {/* Age Range */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Preferred Age Range
            </label>
            <div className="flex gap-3">
              <div className="flex-1">
                <input
                  type="number"
                  value={minAge}
                  min={18}
                  max={maxAge}
                  onChange={(e) => setMinAge(Number(e.target.value))}
                  placeholder="Min"
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
              </div>
              <div className="flex-1">
                <input
                  type="number"
                  value={maxAge}
                  min={minAge}
                  max={100}
                  onChange={(e) => setMaxAge(Number(e.target.value))}
                  placeholder="Max"
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
              </div>
            </div>
            {(errors.ageRange || errors.minAge || errors.maxAge) && (
              <p className="text-xs text-red-400 mt-1">{errors.ageRange || errors.minAge || errors.maxAge}</p>
            )}
          </div>

          {/* Height Range */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Preferred Height Range (cm)
            </label>
            <div className="flex gap-3">
              <div className="flex-1">
                <input
                  type="number"
                  value={minHeight}
                  min={100}
                  max={maxHeight}
                  onChange={(e) => setMinHeight(Number(e.target.value))}
                  placeholder="Min"
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
              </div>
              <div className="flex-1">
                <input
                  type="number"
                  value={maxHeight}
                  min={minHeight}
                  max={250}
                  onChange={(e) => setMaxHeight(Number(e.target.value))}
                  placeholder="Max"
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
              </div>
            </div>
            {(errors.heightRange || errors.minHeight || errors.maxHeight) && (
              <p className="text-xs text-red-400 mt-1">{errors.heightRange || errors.minHeight || errors.maxHeight}</p>
            )}
          </div>

          {/* Gender Preference */}
          <div>
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Preferred Gender
            </label>
            <div className="grid grid-cols-4 gap-2">
              {genderOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPreferenceGender(option.value)}
                  className={`py-2.5 rounded-full border text-sm transition-all ${
                    preferenceGender === option.value
                      ? "border-red-500 bg-red-500/20 text-red-400"
                      : "border-white/20 bg-white/5 text-gray-300 hover:border-red-500/50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] mt-4"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Saving...
              </span>
            ) : (
              "Save Preferences"
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PreferencesPage;