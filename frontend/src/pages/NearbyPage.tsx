import { useState, useEffect } from "react";
import { MapPin, Wifi, Send } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

const moodEmojiMap: Record<string, string> = {
  talk: "💬", love: "❤️", chill: "😌", party: "🎉", deep_talk: "🧠",
};

interface NearbyUser {
  user_id: string;
  full_name: string;
  username: string;
  approximate_distance: number;
  current_mood: string | null;
  user_type: string;
}

const NearbyPage = () => {
  const { user } = useAuth();
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [locationError, setLocationError] = useState("");
  const [sendingRequest, setSendingRequest] = useState<string | null>(null);

  const updateLocationAndFetch = async () => {
    if (!user) return;

    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported");
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const response = await apiFetch("/nearby", {
            method: "POST",
            body: { latitude, longitude, radius: 300 },
          });
          setNearbyUsers(response.nearby || []);
        } catch (error) {
          console.error("Nearby error:", error);
        } finally {
          setLoading(false);
        }
      },
      (err) => {
        setLocationError(err.message === "User denied Geolocation" ? "Please enable location access to find nearby people" : err.message);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    updateLocationAndFetch();
    const interval = setInterval(updateLocationAndFetch, 30000); // Update every 30s
    return () => clearInterval(interval);
  }, [user]);

  const handleSendRequest = async (receiverId: string) => {
    if (!user) return;
    setSendingRequest(receiverId);

    // Check if request already exists
    try {
      await apiFetch("/chat/requests", {
        method: "POST",
        body: { receiverId },
      });
      toast.success("Request sent! 🎉");
    } catch (err: any) {
      toast.error(err.message || "Failed to send request");
    } finally {
      setSendingRequest(null);
    }
  };

  const visibleUsers = showAll ? nearbyUsers : nearbyUsers.slice(0, 4);
  const remaining = nearbyUsers.length - 4;

  return (
    <div className="min-h-screen pb-24 bg-background">
      <div className="sticky top-0 z-40 glass border-b border-border px-5 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">Nearby</h1>
            <p className="text-xs text-muted-foreground mt-0.5">People around your campus</p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success/15">
            <Wifi size={12} className="text-success" />
            <span className="text-[10px] font-medium text-success">Live</span>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="relative mx-4 mt-4 h-40 rounded-2xl overflow-hidden bg-secondary">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="w-4 h-4 rounded-full bg-primary animate-pulse-glow" />
          <div className="absolute inset-0 w-4 h-4 rounded-full bg-primary/20 animate-ping" />
        </div>
        {nearbyUsers.slice(0, 3).map((_, i) => (
          <div key={i} className={`absolute w-3 h-3 rounded-full bg-info/60`}
            style={{ top: `${30 + i * 15}%`, left: `${25 + i * 20}%` }} />
        ))}
        <div className="absolute bottom-3 left-3 flex items-center gap-1 text-[10px] text-muted-foreground">
          <MapPin size={10} /> 300m radius
        </div>
      </div>

      {/* User List */}
      <div className="px-4 mt-4 space-y-2">
        {locationError ? (
          <div className="p-4 rounded-2xl bg-card border border-destructive/20 text-center">
            <p className="text-sm text-destructive">{locationError}</p>
            <button onClick={updateLocationAndFetch} className="mt-2 text-xs text-primary">Try again</button>
          </div>
        ) : loading ? (
          <div className="flex justify-center mt-6">
            <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : nearbyUsers.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm mt-6">No one nearby right now. Check back later!</p>
        ) : (
          <>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              {nearbyUsers.length} people nearby
            </p>
            {visibleUsers.map((u) => (
              <div key={u.user_id} className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border animate-fade-in">
                <div className="w-11 h-11 rounded-full bg-secondary flex items-center justify-center text-base font-bold text-foreground">
                  {u.full_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-foreground">{u.full_name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-foreground">{u.approximate_distance}m away</span>
                    {u.current_mood && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                        {moodEmojiMap[u.current_mood] || ""} {u.current_mood.replace("_", " ")}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleSendRequest(u.user_id)}
                  disabled={sendingRequest === u.user_id}
                  className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
                >
                  <Send size={16} />
                </button>
              </div>
            ))}
            {!showAll && remaining > 0 && (
              <button onClick={() => setShowAll(true)} className="w-full py-3 text-sm font-medium text-primary hover:text-primary/80 transition-colors">
                +{remaining} more people
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default NearbyPage;
