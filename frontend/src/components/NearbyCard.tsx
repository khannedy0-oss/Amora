import { MapPin } from "lucide-react";

interface NearbyUser {
  id: string;
  name: string;
  distance: number;
  mood: string;
  moodEmoji: string;
  isVip?: boolean;
}

const NearbyCard = ({ user }: { user: NearbyUser }) => {
  return (
    <div className={`flex items-center gap-3 p-4 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all duration-200 animate-fade-in ${user.isVip ? "vip-glow" : ""}`}>
      <div className={`w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-lg font-bold text-foreground ${user.isVip ? "ring-2 ring-yellow-400" : ""}`}>
        {user.name.charAt(0)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-sm text-foreground truncate">{user.name}</p>
          {user.isVip && <span className="text-xs">⭐</span>}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <MapPin size={10} /> {user.distance}m
          </span>
          <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
            {user.moodEmoji} {user.mood}
          </span>
        </div>
      </div>
      <button className="px-3 py-1.5 text-xs font-medium rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
        Request
      </button>
    </div>
  );
};

export default NearbyCard;
