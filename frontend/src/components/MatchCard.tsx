import { Heart } from "lucide-react";

interface MatchCardProps {
  name: string;
  compatibility: number;
  traits: string[];
  distance: number;
  isVip?: boolean;
}

const MatchCard = ({ name, compatibility, traits, distance, isVip }: MatchCardProps) => {
  return (
    <div className={`p-4 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all duration-200 animate-fade-in ${isVip ? "vip-glow" : ""}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-full bg-secondary flex items-center justify-center text-base font-bold text-foreground ${isVip ? "ring-2 ring-yellow-400" : ""}`}>
            {name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-sm text-foreground">{name}</p>
              {isVip && <span className="text-xs">⭐</span>}
            </div>
            <p className="text-[10px] text-muted-foreground">{distance}m away</p>
          </div>
        </div>
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/15">
          <Heart size={12} className="text-primary fill-primary" />
          <span className="text-xs font-bold text-primary">{compatibility}%</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {traits.map((trait) => (
          <span key={trait} className="text-[10px] px-2 py-1 rounded-full bg-secondary text-secondary-foreground">
            {trait}
          </span>
        ))}
      </div>
    </div>
  );
};

export default MatchCard;
