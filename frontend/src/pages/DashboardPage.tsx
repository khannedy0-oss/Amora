import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, uploadFile } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Users, Bell, Flame, Sparkles, Zap } from "lucide-react";

interface Story {
  story_id: number;
  user_id: number;
  full_name: string;
  content: string;
  media_url?: string;
  media_type?: string;
  created_at: string;
}

const DashboardPage = () => {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [stories, setStories] = useState<Story[]>([]);
  const [loadingStories, setLoadingStories] = useState(false);
  const [greeting, setGreeting] = useState("");
  const [uploadingStory, setUploadingStory] = useState(false);
  const [streak, setStreak] = useState(0);
  const [suggestedUser, setSuggestedUser] = useState<any>(null);
  const [dailyQuote, setDailyQuote] = useState("");

  // Story viewer state
  const [viewingStory, setViewingStory] = useState<Story | null>(null);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const currentUserId = (user as any)?.id;

  // Daily streak logic
  useEffect(() => {
    const updateStreak = () => {
      const lastLogin = localStorage.getItem("last_login_date");
      const today = new Date().toDateString();
      let currentStreak = parseInt(localStorage.getItem("user_streak") || "0");
      if (lastLogin === today) {
        setStreak(currentStreak);
        return;
      }
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toDateString();
      if (lastLogin === yesterdayStr) {
        currentStreak++;
      } else {
        currentStreak = 1;
      }
      localStorage.setItem("user_streak", currentStreak.toString());
      localStorage.setItem("last_login_date", today);
      setStreak(currentStreak);
    };
    if (user) updateStreak();
  }, [user]);

  // Fetch a random suggested user
  const fetchSuggestedUser = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch("/nearby");
      const nearby = res.nearby || [];
      if (nearby.length > 0) {
        const randomIndex = Math.floor(Math.random() * nearby.length);
        setSuggestedUser(nearby[randomIndex]);
      } else {
        setSuggestedUser(null);
      }
    } catch (error) {
      console.error("Failed to fetch suggested user", error);
    }
  }, [user]);

  // Daily quote
  useEffect(() => {
    const quotes = [
      "✨ Be the energy you want to attract.",
      "💬 Every connection starts with a hello.",
      "🔥 Your vibe attracts your tribe.",
      "🌟 The best is yet to come.",
      "💪 Stay strong, make today count.",
      "😊 Smile, it's contagious!",
    ];
    const index = new Date().getDate() % quotes.length;
    setDailyQuote(quotes[index]);
    fetchSuggestedUser();
  }, [fetchSuggestedUser]);

  // Verify user on mount
  useEffect(() => {
    const verifyUser = async () => {
      const token = localStorage.getItem("campusmatch_token");
      const savedUser = localStorage.getItem("user");
      if (token && savedUser && !user) {
        await refreshProfile();
      }
    };
    verifyUser();
  }, [user, refreshProfile]);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  const loadStories = useCallback(async () => {
    if (!user) return;
    setLoadingStories(true);
    try {
      const response = await apiFetch("/stories");
      const allStories = response.stories || [];
      // Show other users' stories only, not the user's own story (only add button)
      const otherStories = allStories.filter((s: Story) => s.user_id !== currentUserId);
      setStories(otherStories);
    } catch (error) {
      console.error("Failed to load stories:", error);
    } finally {
      setLoadingStories(false);
    }
  }, [user, currentUserId]);

  useEffect(() => {
    if (user) {
      loadStories();
    }
  }, [user, loadStories]);

  // Story viewer functions
  const handleViewStory = (story: Story, index: number) => {
    setViewingStory(story);
    setCurrentStoryIndex(index);
  };

  const closeStoryViewer = () => setViewingStory(null);

  const nextStory = () => {
    if (currentStoryIndex < stories.length - 1) {
      const nextIndex = currentStoryIndex + 1;
      setCurrentStoryIndex(nextIndex);
      setViewingStory(stories[nextIndex]);
    } else {
      closeStoryViewer();
    }
  };

  const prevStory = () => {
    if (currentStoryIndex > 0) {
      const prevIndex = currentStoryIndex - 1;
      setCurrentStoryIndex(prevIndex);
      setViewingStory(stories[prevIndex]);
    }
  };

  const showStoryOptions = () => {
    const choice = window.prompt("Choose story type:\n1 - Write Text\n2 - Upload Photo\n3 - Upload Video");
    if (choice === "1") {
      addTextStory();
    } else if (choice === "2") {
      if (fileInputRef.current) {
        fileInputRef.current.accept = "image/*";
        fileInputRef.current.click();
      }
    } else if (choice === "3") {
      if (videoInputRef.current) {
        videoInputRef.current.accept = "video/*";
        videoInputRef.current.click();
      }
    }
  };

  const addTextStory = async () => {
    const content = window.prompt("Share a quick story for your matches:");
    if (!content || !content.trim()) return;

    setUploadingStory(true);
    try {
      await apiFetch("/stories", {
        method: "POST",
        body: { content: content.trim() },
      });
      toast.success("Story published! ✨");
      await loadStories();
    } catch (error: any) {
      toast.error(error.message || "Could not publish story");
    } finally {
      setUploadingStory(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, type: "image" | "video") => {
    const file = event.target.files?.[0];
    if (!file) return;

    const maxSize = type === "image" ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error(`File too large. Max ${maxSize / (1024 * 1024)}MB`);
      return;
    }

    const caption = window.prompt("Add a caption (optional):");
    setUploadingStory(true);

    try {
      const formData = new FormData();
      formData.append("media", file);
      if (caption && caption.trim()) {
        formData.append("content", caption.trim());
      }
      await uploadFile("/stories/upload", formData);
      toast.success("Story published with media! ✨");
      await loadStories();
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || "Failed to upload story");
    } finally {
      setUploadingStory(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  };

  const handleStoryAction = async (story: Story) => {
    if (story.user_id === currentUserId) {
      toast.error("You cannot send a chat request to yourself");
      return;
    }
    const confirmMessage = `Send a chat request to ${story.full_name}?`;
    if (!window.confirm(confirmMessage)) return;

    try {
      await apiFetch("/chat/requests", {
        method: "POST",
        body: { receiverId: story.user_id },
      });
      toast.success(`Chat request sent to ${story.full_name}! 💬`);
      closeStoryViewer();
    } catch (error: any) {
      console.error("Chat request error:", error);
      toast.error(error.message || "Failed to send chat request");
    }
  };

  const getUserDisplayName = () => {
    if (!user) return "there";
    return (user as any).full_name || (user as any).fullName || "there";
  };

  const getUserInitial = () => {
    if (!user) return "U";
    const name = (user as any).full_name || (user as any).fullName || "";
    return name.charAt(0) || "U";
  };

  const handleSuggestedUserClick = () => {
    if (suggestedUser) {
      navigate(`/profile/${suggestedUser.id}`);
    }
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => handleFileUpload(e, "image")}
        className="hidden"
        accept="image/*"
      />
      <input
        type="file"
        ref={videoInputRef}
        onChange={(e) => handleFileUpload(e, "video")}
        className="hidden"
        accept="video/*"
      />

      {/* Header */}
      <div className="sticky top-0 z-40 bg-black/80 backdrop-blur-md border-b border-red-500/20 px-5 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
              CampusMatch
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {greeting}, {getUserDisplayName()} 👋
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <button
              onClick={() => navigate("/notifications")}
              className="relative w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition"
            >
              <Bell size={18} className="text-white" />
            </button>
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-red-500 to-pink-500 flex items-center justify-center">
              <span className="text-white text-xs font-bold">{getUserInitial()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Stories Section (moved to top) */}
      <div className="px-4 py-4 border-b border-gray-800">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Stories</p>
        <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2">
          {/* Your Story Button - circular + button only */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={showStoryOptions}
              disabled={uploadingStory}
              className="relative w-16 h-16 rounded-full p-[2px] hover:scale-105 transition-transform"
              style={{
                background: "linear-gradient(135deg, #ff2e63, #ffd700, #ff2e63)",
                backgroundSize: "200% 200%",
                animation: "gradientMove 3s ease infinite",
              }}
            >
              <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
                {uploadingStory ? (
                  <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <span className="text-3xl font-bold text-white">+</span>
                )}
              </div>
            </button>
            <span className="text-xs text-gray-400 mt-1">You</span>
          </div>

          {loadingStories ? (
            <div className="flex items-center justify-center px-4">
              <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : stories.length === 0 ? (
            <div className="flex items-center justify-center px-4">
              <p className="text-xs text-gray-500">No stories yet</p>
            </div>
          ) : (
            stories.map((story, idx) => (
              <button
                key={story.story_id}
                onClick={() => handleViewStory(story, idx)}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-16 h-16 rounded-full bg-gradient-to-r from-red-500 to-pink-500 p-[2px]">
                  <div className="w-full h-full rounded-full bg-gray-800 flex items-center justify-center overflow-hidden">
                    {story.media_url ? (
                      story.media_type === "image" ? (
                        <span className="text-2xl">📷</span>
                      ) : (
                        <span className="text-2xl">🎥</span>
                      )
                    ) : (
                      <span className="text-2xl">📝</span>
                    )}
                  </div>
                </div>
                <span className="text-xs text-gray-400 group-hover:text-red-400 transition">
                  {story.full_name.split(" ")[0]}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Unique Features Section */}
      <div className="px-4 py-4 space-y-4">
        {/* Streak Card */}
        <div className="bg-gradient-to-r from-orange-500/20 to-red-500/20 rounded-2xl p-4 border border-orange-500/30 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-orange-500 to-red-500 flex items-center justify-center">
              <Flame size={20} className="text-white" />
            </div>
            <div>
              <p className="text-white font-semibold">Daily Streak</p>
              <p className="text-2xl font-bold text-white">{streak} day{streak !== 1 ? "s" : ""}</p>
            </div>
            <div className="flex-1 text-right">
              <p className="text-xs text-gray-300">Keep logging in to increase your streak! 🔥</p>
            </div>
          </div>
        </div>

        {/* Daily Quote Card */}
        <div className="bg-white/5 rounded-2xl p-4 border border-white/10 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <Sparkles size={20} className="text-yellow-400 mt-0.5" />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider">Daily Inspiration</p>
              <p className="text-sm text-white mt-1">{dailyQuote}</p>
            </div>
          </div>
        </div>

        {/* Quick Match Suggestion */}
        {suggestedUser && (
          <div
            className="bg-gradient-to-r from-pink-500/20 to-purple-500/20 rounded-2xl p-4 border border-pink-500/30 backdrop-blur-sm cursor-pointer hover:scale-[1.02] transition-transform"
            onClick={handleSuggestedUserClick}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-pink-500 to-purple-500 flex items-center justify-center">
                <Zap size={20} className="text-white" />
              </div>
              <div className="flex-1">
                <p className="text-white font-semibold">Quick Match</p>
                <p className="text-sm text-gray-300">{suggestedUser.full_name}</p>
                <p className="text-xs text-gray-400">
                  {suggestedUser.distance_km ? `${suggestedUser.distance_km} km away` : "Nearby"}
                </p>
              </div>
              <button className="px-3 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-pink-600 text-white text-xs font-medium">
                Say Hi
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Call‑to‑action: Mood Rooms */}
      <div className="px-4 py-2 pb-24">
        <div className="bg-gradient-to-r from-red-500/20 to-pink-500/20 rounded-2xl p-4 border border-red-500/30 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-semibold">✨ Mood Rooms</p>
              <p className="text-xs text-gray-300 mt-0.5">Join a room based on your vibe and play Truth or Dare</p>
            </div>
            <button
              onClick={() => navigate("/mood-rooms")}
              className="px-4 py-2 rounded-full bg-gradient-to-r from-red-600 to-pink-600 text-white text-sm font-medium shadow-lg hover:scale-105 transition"
            >
              <Users size={16} className="inline mr-1" /> Explore
            </button>
          </div>
        </div>
      </div>

      {/* Story Viewer Modal (unchanged) */}
      {viewingStory && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
          onClick={closeStoryViewer}
        >
          <div
            className="relative w-full max-w-lg mx-4 bg-black rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeStoryViewer}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition"
            >
              ✕
            </button>

            {stories.length > 1 && (
              <>
                <button
                  onClick={prevStory}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition"
                >
                  ◀
                </button>
                <button
                  onClick={nextStory}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition"
                >
                  ▶
                </button>
              </>
            )}

            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-r from-red-500 to-pink-500 p-[2px]">
                  <div className="w-full h-full rounded-full bg-gray-800 flex items-center justify-center">
                    <span className="text-white text-lg font-bold">
                      {viewingStory.full_name.charAt(0)}
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-white font-semibold">{viewingStory.full_name}</p>
                  <p className="text-xs text-gray-400">
                    {new Date(viewingStory.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {viewingStory.media_url ? (
                viewingStory.media_type === "image" ? (
                  <img
                    src={`${import.meta.env.VITE_API_URL || "http://localhost:4000"}${viewingStory.media_url}`}
                    alt="Story"
                    className="w-full rounded-lg max-h-[60vh] object-contain"
                  />
                ) : (
                  <video
                    src={`${import.meta.env.VITE_API_URL || "http://localhost:4000"}${viewingStory.media_url}`}
                    controls
                    autoPlay
                    className="w-full rounded-lg max-h-[60vh]"
                  />
                )
              ) : null}

              {viewingStory.content && (
                <div className="mt-4 p-4 bg-white/5 rounded-xl">
                  <p className="text-white text-base leading-relaxed">{viewingStory.content}</p>
                </div>
              )}

              {viewingStory.user_id !== currentUserId && (
                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => handleStoryAction(viewingStory)}
                    className="flex-1 py-2 rounded-full bg-gradient-to-r from-red-600 to-pink-600 text-white text-sm font-medium"
                  >
                    💬 Send Message
                  </button>
                </div>
              )}
            </div>

            <div className="absolute top-0 left-0 right-0 flex gap-1 p-1">
              {stories.map((_, idx) => (
                <div
                  key={idx}
                  className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                    idx === currentStoryIndex
                      ? "bg-red-500"
                      : idx < currentStoryIndex
                      ? "bg-white/60"
                      : "bg-white/20"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <style>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        @keyframes gradientMove {
          0%, 100% {
            background-position: 0% 0%;
          }
          50% {
            background-position: 100% 100%;
          }
        }
        .animate-pulse {
          animation: pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.7;
          }
        }
        .hover\\:scale-102:hover {
          transform: scale(1.02);
        }
      `}</style>
    </div>
  );
};

export default DashboardPage;