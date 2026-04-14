import { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
  status?: string;
}

interface Conversation {
  id: string;
  otherUserId: string;
  otherName: string;
  otherUsername: string;
}

const ChatDetailPage = () => {
  const { conversationId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch conversation details and messages
  const loadConversation = async () => {
    if (!conversationId || !user) return;

    try {
      setLoading(true);
      console.log("📥 Loading conversation:", conversationId);
      
      // Get conversation details from conversations list
      const convResponse = await apiFetch("/chat/conversations");
      const conv = (convResponse.conversations || []).find((c: any) => c.id === conversationId);
      
      if (conv) {
        setConversation({
          id: conv.id,
          otherUserId: conv.otherUserId,
          otherName: conv.otherName,
          otherUsername: conv.otherUsername,
        });
      }

      // Load messages
      await fetchMessages();
    } catch (error) {
      console.error("Failed to load conversation:", error);
      toast.error("Failed to load conversation");
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async () => {
    if (!conversationId) return;
    
    try {
      console.log("📥 Fetching messages for conversation:", conversationId);
      const response = await apiFetch(`/chat/conversations/${conversationId}/messages`);
      setMessages(response.messages || []);
      scrollToBottom();
    } catch (error) {
      console.error("Failed to load messages:", error);
      toast.error("Failed to load messages");
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !user || !conversationId || sending) return;
    
    const messageText = newMessage.trim();
    setNewMessage("");
    setSending(true);

    try {
      console.log("📤 Sending message to conversation:", conversationId);
      console.log("📤 Message content:", messageText);
      
      const response = await apiFetch(`/chat/conversations/${conversationId}/messages`, {
        method: "POST",
        body: { content: messageText },
      });

      console.log("📤 Send response:", response);
      
      if (response.success) {
        await fetchMessages();
      } else {
        throw new Error("Failed to send message");
      }
    } catch (error: any) {
      console.error("Failed to send message:", error);
      toast.error(error.message || "Failed to send message");
      // Restore message if failed
      setNewMessage(messageText);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  useEffect(() => {
    loadConversation();
  }, [conversationId, user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const currentUserId = (user as any)?.id;

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-black">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-black/90 backdrop-blur-md border-b border-red-500/20 px-4 py-3 flex items-center gap-3">
        <button 
          onClick={() => navigate("/chat")} 
          className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition"
        >
          <ArrowLeft size={18} className="text-white" />
        </button>
        <div className="w-10 h-10 rounded-full bg-gradient-to-r from-red-500 to-pink-500 flex items-center justify-center">
          <span className="text-white font-bold text-lg">
            {conversation?.otherName?.charAt(0) || "?"}
          </span>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{conversation?.otherName || "..."}</p>
          <p className="text-[10px] text-gray-400">@{conversation?.otherUsername || "username"}</p>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-center mt-20">
            <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <p className="text-gray-400 text-sm">No messages yet</p>
            <p className="text-xs text-gray-500 mt-1">Send a message to start the conversation!</p>
          </div>
        )}
        
        {messages.map((msg) => {
          const isMe = msg.sender_id === currentUserId;
          return (
            <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] ${isMe ? "order-2" : "order-1"}`}>
                <div
                  className={`px-4 py-2.5 rounded-2xl text-sm ${
                    isMe
                      ? "bg-gradient-to-r from-red-600 to-pink-600 text-white rounded-br-sm"
                      : "bg-white/10 text-white rounded-bl-sm"
                  }`}
                >
                  {msg.content}
                </div>
                <div className={`flex items-center gap-1 mt-1 ${isMe ? "justify-end" : "justify-start"}`}>
                  <span className="text-[10px] text-gray-500">{formatTime(msg.created_at)}</span>
                  {isMe && msg.is_read && (
                    <span className="text-[10px] text-blue-400">✓✓ Read</span>
                  )}
                  {isMe && !msg.is_read && msg.status === "sent" && (
                    <span className="text-[10px] text-gray-500">✓ Sent</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Message Input */}
      <div className="border-t border-white/10 p-3 bg-black/90">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Type a message..."
            maxLength={1000}
            className="flex-1 h-10 px-4 rounded-full bg-white/10 text-white placeholder:text-gray-400 outline-none border border-white/20 focus:border-red-500/50 transition-all text-sm"
          />
          <button
            onClick={handleSend}
            disabled={!newMessage.trim() || sending}
            className="w-10 h-10 rounded-full bg-gradient-to-r from-red-600 to-pink-600 flex items-center justify-center hover:scale-105 transition disabled:opacity-50"
          >
            <Send size={18} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatDetailPage;