import { Bell, Sparkles, MessageCircle, Calendar } from "lucide-react";

const NotificationsPage = () => {
  const notifications = [
    { title: "New match alert", description: "Someone nearby liked your profile.", icon: Sparkles },
    { title: "Event reminder", description: "Campus board game night starts soon.", icon: Calendar },
    { title: "Chat waiting", description: "You have unread messages in your chat feed.", icon: MessageCircle },
    { title: "VIP access", description: "Upgrade to VIP to unlock premium visibility.", icon: Bell },
  ];

  return (
    <div className="min-h-screen pb-24 bg-background">
      <div className="sticky top-0 z-40 glass border-b border-border px-5 py-4">
        <h1 className="text-xl font-bold text-foreground">Notifications</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Stay up to date with your matches and events</p>
      </div>

      <div className="px-4 pt-5 space-y-4">
        {notifications.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="mt-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Icon size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                </div>
              </div>
            </div>
          );
        })}

        <div className="rounded-3xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-foreground">Tip</p>
          <p className="text-sm text-muted-foreground mt-2">Keep your profile picture updated to increase your matches and event RSVPs.</p>
        </div>
      </div>
    </div>
  );
};

export default NotificationsPage;
