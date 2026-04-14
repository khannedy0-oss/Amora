import { useState } from "react";

const moods = [
  { emoji: "💬", label: "Talk", color: "from-blue-500/20 to-blue-600/10" },
  { emoji: "❤️", label: "Love", color: "from-pink-500/20 to-red-500/10" },
  { emoji: "😌", label: "Chill", color: "from-green-500/20 to-emerald-500/10" },
  { emoji: "🎉", label: "Party", color: "from-yellow-500/20 to-orange-500/10" },
  { emoji: "🧠", label: "Deep Talk", color: "from-purple-500/20 to-violet-500/10" },
];

interface MoodSelectorProps {
  selectedMood: string | null;
  onSelect: (mood: string) => void;
}

const MoodSelector = ({ selectedMood, onSelect }: MoodSelectorProps) => {
  return (
    <div className="grid grid-cols-2 gap-3 px-1">
      {moods.map((mood) => {
        const isSelected = selectedMood === mood.label;
        return (
          <button
            key={mood.label}
            onClick={() => onSelect(mood.label)}
            className={`relative flex items-center gap-3 p-4 rounded-2xl border transition-all duration-300 ${
              isSelected
                ? "border-primary bg-primary/10 glow-primary scale-[1.02]"
                : "border-border bg-card hover:border-primary/30 hover:bg-card/80"
            } ${mood.label === "Deep Talk" ? "col-span-2" : ""}`}
          >
            <span className="text-3xl">{mood.emoji}</span>
            <div className="text-left">
              <p className={`font-semibold text-sm ${isSelected ? "text-primary" : "text-foreground"}`}>
                {mood.label}
              </p>
            </div>
            {isSelected && (
              <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary animate-pulse-glow" />
            )}
          </button>
        );
      })}
    </div>
  );
};

export default MoodSelector;
