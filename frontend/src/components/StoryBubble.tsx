interface StoryBubbleProps {
  name: string;
  hasStory: boolean;
  isOwn?: boolean;
  onClick?: () => void;
}

const StoryBubble = ({ name, hasStory, isOwn, onClick }: StoryBubbleProps) => {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 flex-shrink-0">
      <div className={`w-16 h-16 rounded-full flex items-center justify-center text-lg font-bold text-foreground ${
        hasStory
          ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
          : "ring-1 ring-border"
      } bg-secondary`}>
        {isOwn ? "+" : name.charAt(0)}
      </div>
      <span className="text-[10px] text-muted-foreground truncate w-16 text-center">
        {isOwn ? "Your story" : name}
      </span>
    </button>
  );
};

export default StoryBubble;
