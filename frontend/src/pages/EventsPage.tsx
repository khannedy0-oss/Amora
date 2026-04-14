import { useState, useEffect } from "react";
import { Calendar, MapPin, Clock, Plus, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  event_date: string;
  created_by: string;
  creator_name: string;
  created_at: string;
}

const EventsPage = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    location: "",
    event_date: "",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const response = await apiFetch("/events");
      const allEvents = response.events || [];
      // 🔥 Keep only events created by the current user
      const myEvents = allEvents.filter(
        (event: Event) => event.created_by === (user as any)?.id
      );
      setEvents(myEvents);
    } catch (error) {
      console.error("Failed to load events", error);
      toast.error("Could not load events");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEvent = async () => {
    // Validate required fields
    if (!newEvent.title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!newEvent.location.trim()) {
      toast.error("Location is required");
      return;
    }
    if (!newEvent.event_date) {
      toast.error("Event date is required");
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/events", {
        method: "POST",
        body: {
          title: newEvent.title.trim(),
          description: newEvent.description.trim(),
          location: newEvent.location.trim(),
          event_date: newEvent.event_date,
        },
      });
      toast.success("Event created!");
      setShowCreateModal(false);
      setNewEvent({ title: "", description: "", location: "", event_date: "" });
      await fetchEvents(); // refresh – will now show the new event
    } catch (error: any) {
      console.error("Failed to create event", error);
      toast.error(error.message || "Failed to create event");
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen pb-24 bg-black">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-black/80 backdrop-blur-md border-b border-red-500/20 px-5 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
          My Events
        </h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="w-9 h-9 rounded-full bg-gradient-to-r from-red-600 to-pink-600 flex items-center justify-center shadow-lg hover:scale-105 transition"
        >
          <Plus size={18} className="text-white" />
        </button>
      </div>

      {/* Events List */}
      <div className="px-4 py-4 space-y-4">
        {loading ? (
          <div className="flex justify-center mt-10">
            <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : events.length === 0 ? (
          <div className="text-center mt-20">
            <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-4">
              <Calendar size={32} className="text-gray-400" />
            </div>
            <p className="text-gray-400 text-sm">You haven't created any events yet</p>
            <p className="text-xs text-gray-500 mt-1">Tap the + button to create your first event!</p>
          </div>
        ) : (
          events.map((event) => (
            <div
              key={event.id}
              className="p-5 rounded-2xl bg-gradient-to-r from-red-500/10 to-pink-500/10 border border-red-500/20 backdrop-blur-sm"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center shadow-md">
                  <Calendar size={22} className="text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-white text-lg">{event.title}</h3>
                  <p className="text-sm text-gray-300 mt-1">{event.description}</p>
                  <div className="flex flex-wrap items-center gap-4 mt-3">
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <MapPin size={12} className="text-red-400" />
                      {event.location}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Clock size={12} className="text-red-400" />
                      {formatDate(event.event_date)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Event Modal (unchanged) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-black border border-white/20 rounded-2xl w-full max-w-md p-6 relative">
            <button
              onClick={() => setShowCreateModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold text-white mb-4">Create New Event</h2>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Event title *"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
              />
              <textarea
                placeholder="Description (optional)"
                value={newEvent.description}
                onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                rows={3}
                className="w-full p-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all resize-none"
              />
              <input
                type="text"
                placeholder="Location *"
                value={newEvent.location}
                onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
              />
              <input
                type="datetime-local"
                value={newEvent.event_date}
                onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
              />
              <button
                onClick={handleCreateEvent}
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold hover:opacity-90 transition disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create Event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventsPage;