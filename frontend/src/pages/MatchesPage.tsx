import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, isBackendNetworkError } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const moodEmojiMap: Record<string, string> = {
  talk: "💬", love: "❤️", chill: "😌", party: "🎉", deep_talk: "🧠",
};

interface MatchResult {
  user_id: string;
  full_name: string;
  username: string;
  compatibility: number;
  shared_traits: string[];
  approximate_distance: number;
  current_mood: string | null;
}

const MatchesPage = () => {
  const { user, profile } = useAuth();
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    const fetchMatches = async () => {
      try {
        const response = await apiFetch("/match/find");
        setMatches(response.matches || []);
      } catch (error) {
        if (isBackendNetworkError(error)) {
          navigate("/offline");
          return;
        }
        console.error("Match error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchMatches();
  }, [user, navigate]);

  const userTraits = profile?.interests || [];

  return (
    <div className="min-h-screen pb-24 bg-background">
      <div className="sticky top-0 z-40 glass border-b border-border px-5 py-4">
        <h1 className="text-xl font-bold text-foreground">My Type</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Smart matches based on your mutual preferences</p>
      </div>

      {/* Your Traits */}
      <div className="px-4 pt-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Your traits</p>
        <div className="flex flex-wrap gap-1.5">
          {userTraits.length > 0 ? userTraits.map((t) => (
            <span key={t} className="text-xs px-3 py-1.5 rounded-full bg-primary/15 text-primary font-medium">{t}</span>
          )) : (
            <p className="text-xs text-muted-foreground">Add interests in your profile to get better matches</p>
          )}
        </div>
      </div>

      {/* Matches */}
      <div className="px-4 pt-5 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Top matches nearby</p>
        {loading ? (
          <div className="flex justify-center mt-6">
            <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : matches.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center mt-6">No matches found yet. Make sure your location is enabled and you have interests set.</p>
        ) : (
          matches.map((m) => (
            <div key={m.user_id} className="p-4 rounded-2xl bg-card border border-border animate-fade-in">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-lg font-bold text-foreground">
                  {m.full_name.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-foreground">{m.full_name}</p>
                    <span className="text-sm font-bold text-primary">{m.compatibility}%</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    {m.approximate_distance < 9999 && (
                      <span className="text-[10px] text-muted-foreground">{m.approximate_distance}m</span>
                    )}
                    {m.current_mood && (
                      <span className="text-[10px] text-muted-foreground">
                        {moodEmojiMap[m.current_mood]} {m.current_mood.replace("_", " ")}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {m.shared_traits.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-3">
                  {m.shared_traits.map((t) => (
                    <span key={t} className="text-[10px] px-2 py-1 rounded-full bg-primary/10 text-primary">{t}</span>
                  ))}
                </div>
              )}
              {/* Compatibility bar */}
              <div className="mt-3 h-1.5 rounded-full bg-secondary overflow-hidden">
                <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${m.compatibility}%` }} />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default MatchesPage;
