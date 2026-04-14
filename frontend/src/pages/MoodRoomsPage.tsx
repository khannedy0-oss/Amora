import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";
import { Heart, Gamepad2, BookOpen, Smile, Sparkles, Send, LogOut, Users } from "lucide-react";

interface Room {
  id: string;
  mood_type: string;
  expires_at: string;
}

interface Message {
  id: string;
  user_id: string;
  full_name: string;
  message: string;
  is_game_action: boolean;
  created_at: string;
  profile_pic: string | null;
}

const MOODS = [
  { type: "love", label: "Love", emoji: "❤️", icon: Heart, color: "from-pink-500 to-rose-500", bg: "bg-pink-500/20" },
  { type: "game", label: "Game", emoji: "🎮", icon: Gamepad2, color: "from-purple-500 to-indigo-500", bg: "bg-purple-500/20" },
  { type: "story", label: "Story", emoji: "📖", icon: BookOpen, color: "from-blue-500 to-cyan-500", bg: "bg-blue-500/20" },
  { type: "funny", label: "Funny", emoji: "😂", icon: Smile, color: "from-yellow-500 to-orange-500", bg: "bg-yellow-500/20" },
  { type: "fashion", label: "Fashion", emoji: "👗", icon: Sparkles, color: "from-emerald-500 to-teal-500", bg: "bg-emerald-500/20" },
];

const MoodRoomsPage = () => {
  const navigate = useNavigate();
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [gameActive, setGameActive] = useState(false);
  const [currentPlayerId, setCurrentPlayerId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const joinMood = async (moodType: string) => {
    setLoading(true);
    try {
      const res = await apiFetch("/mood-rooms/auto-join", {
        method: "POST",
        body: { mood_type: moodType },
      });
      const room = res.room;
      setSelectedRoom(room);
      await fetchMessages(room.id);
      setGameActive(false);
      setCurrentPlayerId(null);
      toast.success(`Joined ${moodType} room!`);
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Could not join mood room");
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (roomId: string) => {
    try {
      const res = await apiFetch(`/mood-rooms/${roomId}/messages`);
      setMessages(res.messages || []);
      scrollToBottom();
    } catch (error) {
      console.error(error);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedRoom) return;
    try {
      await apiFetch(`/mood-rooms/${selectedRoom.id}/messages`, {
        method: "POST",
        body: { message: newMessage },
      });
      setNewMessage("");
      await fetchMessages(selectedRoom.id);
    } catch (error) {
      toast.error("Failed to send message");
    }
  };

  const startGame = async () => {
    try {
      const res = await apiFetch(`/mood-rooms/${selectedRoom?.id}/game/start`, { method: "POST" });
      setGameActive(true);
      setCurrentPlayerId(res.current_player_id);
      toast.info("Game started!");
      await fetchMessages(selectedRoom!.id);
    } catch (error: any) {
      toast.error(error.message || "Failed to start game");
    }
  };

  const performGameAction = async (type: "truth" | "dare") => {
    try {
      await apiFetch(`/mood-rooms/${selectedRoom?.id}/game/action`, {
        method: "POST",
        body: { action_type: type },
      });
      toast.success(`${type.toUpperCase()} action sent!`);
      await fetchMessages(selectedRoom!.id);
      const gameRes = await apiFetch(`/mood-rooms/${selectedRoom!.id}/game/status`);
      setCurrentPlayerId(gameRes.current_player_id);
    } catch (error: any) {
      toast.error(error.message || "Action failed");
    }
  };

  const leaveRoom = async () => {
    if (!selectedRoom) return;
    try {
      await apiFetch(`/mood-rooms/${selectedRoom.id}/leave`, { method: "POST" });
      setSelectedRoom(null);
      toast("Left room");
    } catch (error) {
      toast.error("Could not leave room");
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  useEffect(() => {
    if (selectedRoom) {
      fetchMessages(selectedRoom.id);
      const interval = setInterval(() => fetchMessages(selectedRoom.id), 3000);
      return () => clearInterval(interval);
    }
  }, [selectedRoom]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const currentUserId = localStorage.getItem("userId");
  const isMyTurn = currentPlayerId === currentUserId;

  // Format timestamp to HH:MM
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Render chat view (WhatsApp style)
  if (selectedRoom) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-40 bg-black/80 backdrop-blur-md border-b border-red-500/20 px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <button onClick={() => setSelectedRoom(null)} className="text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h2 className="text-lg font-bold capitalize">{selectedRoom.mood_type} Room</h2>
              <p className="text-xs text-gray-400 flex items-center gap-1"><Users size={12} /> Group chat</p>
            </div>
          </div>
          <button onClick={leaveRoom} className="text-red-400 text-sm px-3 py-1 rounded-full bg-white/5">
            Leave
          </button>
        </div>

        {/* Game button */}
        <div className="px-4 py-2 border-b border-white/10">
          <button
            onClick={startGame}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs shadow-lg"
          >
            🎮 Start Truth or Dare
          </button>
          {gameActive && (
            <div className="mt-2 text-xs text-yellow-400">
              {isMyTurn ? "🎲 It's your turn! Choose Truth or Dare." : "⏳ Waiting for other player's turn..."}
            </div>
          )}
        </div>

        {/* Messages area (WhatsApp style) */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 custom-scrollbar">
          {messages.map((msg) => {
            const isOwn = msg.user_id === currentUserId;
            const profilePic = msg.profile_pic || null;
            const firstLetter = msg.full_name.charAt(0).toUpperCase();
            return (
              <div key={msg.id} className="flex gap-3 items-start group">
                {/* Avatar – clickable to profile */}
                <button
                  onClick={() => navigate(`/profile/${msg.user_id}`)}
                  className="shrink-0 w-9 h-9 rounded-full bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center overflow-hidden"
                >
                  {profilePic ? (
                    <img src={profilePic} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white font-bold text-sm">{firstLetter}</span>
                  )}
                </button>
                {/* Message bubble */}
                <div className="flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <button
                      onClick={() => navigate(`/profile/${msg.user_id}`)}
                      className="text-sm font-semibold text-white hover:underline"
                    >
                      {msg.full_name}
                    </button>
                    <span className="text-[10px] text-gray-500">{formatTime(msg.created_at)}</span>
                  </div>
                  <div className={`mt-0.5 text-sm ${msg.is_game_action ? "text-yellow-300 italic" : "text-gray-200"} break-words`}>
                    {msg.message}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Message input */}
        <div className="border-t border-white/10 p-3 bg-black/80 backdrop-blur-sm">
          <div className="flex gap-2">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Type a message..."
              className="flex-1 bg-white/10 rounded-full px-4 py-2 text-sm outline-none focus:ring-1 focus:ring-red-500"
            />
            <button onClick={sendMessage} className="bg-red-600 px-4 rounded-full text-sm">
              <Send size={16} />
            </button>
          </div>

          {/* Game action buttons (only when active and your turn) */}
          {gameActive && isMyTurn && (
            <div className="flex gap-2 justify-center mt-3">
              <button onClick={() => performGameAction("truth")} className="px-4 py-1.5 rounded-full bg-blue-600 text-xs">
                Truth
              </button>
              <button onClick={() => performGameAction("dare")} className="px-4 py-1.5 rounded-full bg-orange-600 text-xs">
                Dare
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Main selection screen (unchanged, with attractive buttons)
  return (
    <div className="min-h-screen bg-black text-white p-6 pb-24">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
          Mood Rooms
        </h1>
        <p className="text-gray-400 text-sm mt-2">Choose your vibe and connect with like-minded people</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md mx-auto">
        {MOODS.map((mood) => {
          const Icon = mood.icon;
          return (
            <button
              key={mood.type}
              onClick={() => joinMood(mood.type)}
              disabled={loading}
              className={`group relative overflow-hidden rounded-2xl p-6 transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-50 ${mood.bg} border border-white/10 backdrop-blur-sm`}
            >
              <div className="absolute inset-0 bg-gradient-to-r opacity-0 group-hover:opacity-20 transition-opacity duration-300" style={{ background: `linear-gradient(135deg, ${mood.color.split(' ')[1]}, ${mood.color.split(' ')[2]})` }} />
              <div className="relative flex flex-col items-center gap-2">
                <div className="text-5xl">{mood.emoji}</div>
                <Icon size={28} className="text-red-400" />
                <span className="text-lg font-semibold">{mood.label}</span>
                <span className="text-xs text-gray-400">Tap to join</span>
              </div>
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="w-10 h-10 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
};

export default MoodRoomsPage;