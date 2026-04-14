interface ChatItemProps {
  name: string;
  lastMessage: string;
  time: string;
  mood: string;
  moodEmoji: string;
  unread?: number;
  isOnline?: boolean;
  onClick?: () => void;
}

const ChatItem = ({ name, lastMessage, time, mood, moodEmoji, unread, isOnline, onClick }: ChatItemProps) => {
  return (
    <button onClick={onClick} className="flex items-center gap-3 p-4 w-full text-left hover:bg-secondary/50 transition-colors rounded-xl">
      <div className="relative">
        <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-lg font-bold text-foreground">
          {name.charAt(0)}
        </div>
        {isOnline && (
          <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success border-2 border-background" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-sm text-foreground truncate">{name}</p>
          <span className="text-[10px] text-muted-foreground flex-shrink-0">{time}</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <p className="text-xs text-muted-foreground truncate">{lastMessage}</p>
          {unread && unread > 0 && (
            <span className="ml-2 flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
              {unread}
            </span>
          )}
        </div>
        <span className="text-[10px] text-primary/70 mt-0.5 inline-block">
          {moodEmoji} {mood}
        </span>
      </div>
    </button>
  );
};

export default ChatItem;
