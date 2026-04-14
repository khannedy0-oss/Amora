import { useState, useEffect, useRef, useCallback } from "react";
import {
  Search, Send, Smile, Users, Calendar, CheckCheck, Check,
  ArrowLeft, MessageCircle, UserPlus, Circle, Trash2, MoreVertical,
  Mic, Image as ImageIcon, Phone, Video, Sticker, X, Camera, UserPlus as InviteIcon, Plus, ImageUp, Trash
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch, uploadFile } from "@/lib/api";
import { toast } from "sonner";
import EmojiPicker from "emoji-picker-react";

// ---------- Types ----------
interface ChatConversation {
  id: string;
  otherUserId: string;
  otherName: string;
  otherUsername: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  lastMessageStatus?: "sent" | "delivered" | "read";
  otherProfilePic?: string | null;
}

interface ChatRequest {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_username: string;
  status: string;
  created_at: string;
  sender_profile_pic?: string | null;
}

interface CampusEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  event_date: string;
  created_by: string;
  creator_name: string;
}

interface Group {
  id: string;
  name: string;
  description?: string;
  avatar?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount: number;
  members: Array<{ id: string; full_name: string; profile_pic?: string }>;
  created_by: string;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  is_read: boolean;
  status: string;
  created_at: string;
  media_url?: string;
  media_type?: "image" | "voice" | "sticker";
}

const ChatPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const [tab, setTab] = useState<"chats" | "requests" | "events" | "groups">("chats");
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [requests, setRequests] = useState<ChatRequest[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [selectedChat, setSelectedChat] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [showChatView, setShowChatView] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null);
  const [otherUserProfilePic, setOtherUserProfilePic] = useState<string | null>(null);
  const [currentUserProfilePic, setCurrentUserProfilePic] = useState<string | null>(null);
  const [otherUserOnline, setOtherUserOnline] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Group creation modal state (enhanced)
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [groupAvatarFile, setGroupAvatarFile] = useState<File | null>(null);
  const [groupAvatarPreview, setGroupAvatarPreview] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<Array<{ id: string; full_name: string; profile_pic?: string }>>([]);
  const [searchUserQuery, setSearchUserQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ id: string; full_name: string; username: string; profile_pic?: string }>>([]);
  const [searching, setSearching] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Invite contacts modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [phoneNumbers, setPhoneNumbers] = useState("");
  const [sendingInvites, setSendingInvites] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const groupAvatarInputRef = useRef<HTMLInputElement>(null);

  // ---- API Helpers ----
  const fetchConversations = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const res = await apiFetch("/chat/conversations");
      setConversations(res.conversations || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRequests = async () => {
    if (!user) return;
    try {
      setLoadingRequests(true);
      const res = await apiFetch("/chat/requests");
      setRequests(res.requests || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRequests(false);
    }
  };

  const fetchEvents = async () => {
    if (!user) return;
    try {
      setLoadingEvents(true);
      const res = await apiFetch("/events");
      const allEvents = res.events || [];
      const myEvents = allEvents.filter((e: CampusEvent) => e.created_by === (user as any)?.id);
      setEvents(myEvents);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEvents(false);
    }
  };

  const fetchGroups = async () => {
    if (!user) return;
    try {
      setLoadingGroups(true);
      const res = await apiFetch("/groups");
      setGroups(res.groups || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGroups(false);
    }
  };

  const fetchMessages = async (convId: string) => {
    try {
      const res = await apiFetch(`/chat/messages/${convId}`);
      setMessages(res.messages || []);
      scrollToBottom();
    } catch (err) {
      console.error(err);
    }
  };

  const fetchProfilePicture = async (userId: string) => {
    try {
      const res = await apiFetch(`/user/${userId}/profile`);
      return res.profile_pic || res.profilePicture || null;
    } catch {
      return null;
    }
  };

  const computeOnlineStatus = (lastMessageTime: string) => {
    if (!lastMessageTime) return false;
    const last = new Date(lastMessageTime).getTime();
    const now = Date.now();
    return now - last < 5 * 60 * 1000;
  };

  const scrollToBottom = () => {
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  // ---- Effects ----
  useEffect(() => {
    if (user) {
      fetchConversations();
      fetchRequests();
      fetchEvents();
      fetchGroups();
    }
  }, [user]);

  useEffect(() => {
    if (conversationId && conversations.length > 0) {
      const conv = conversations.find(c => c.id === conversationId);
      if (conv && !showChatView) {
        setSelectedChat(conv);
        setShowChatView(true);
        fetchMessages(conversationId);
        setOtherUserProfilePic(conv.otherProfilePic || null);
        if (!conv.otherProfilePic) {
          fetchProfilePicture(conv.otherUserId).then(pic => setOtherUserProfilePic(pic));
        }
        setOtherUserOnline(computeOnlineStatus(conv.lastMessageTime));
      }
    }
  }, [conversationId, conversations]);

  useEffect(() => {
    if (user) {
      fetchProfilePicture(user.id).then(pic => setCurrentUserProfilePic(pic));
    }
  }, [user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ---- Message Actions (unchanged) ----
  const deleteMessage = async (messageId: string) => {
    try {
      await apiFetch(`/chat/messages/${messageId}`, { method: "DELETE" });
      setMessages(prev => prev.filter(m => m.id !== messageId));
      toast.success("Message deleted");
    } catch {
      toast.error("Could not delete message");
    }
  };

  const sendTextMessage = async () => {
    if (!messageInput.trim() || !selectedChat || sending) return;
    setSending(true);
    try {
      const res = await apiFetch("/chat/messages", {
        method: "POST",
        body: {
          conversationId: selectedChat.id,
          message: messageInput.trim(),
          receiverId: selectedChat.otherUserId,
        },
      });
      if (res.success) {
        setMessageInput("");
        await fetchMessages(selectedChat.id);
        await fetchConversations();
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to send");
    } finally {
      setSending(false);
    }
  };

  const sendMediaMessage = async (file: File, type: "image" | "voice" | "sticker") => {
    if (!selectedChat) return;
    const formData = new FormData();
    formData.append("media", file);
    formData.append("conversationId", selectedChat.id);
    formData.append("receiverId", selectedChat.otherUserId);
    formData.append("mediaType", type);
    setSending(true);
    try {
      await uploadFile("/chat/messages/media", formData);
      await fetchMessages(selectedChat.id);
      await fetchConversations();
      toast.success(`${type} sent`);
    } catch {
      toast.error(`Failed to send ${type}`);
    } finally {
      setSending(false);
    }
  };

  const startVoiceRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    audioChunksRef.current = [];
    recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
    recorder.onstop = async () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      const file = new File([audioBlob], "voice.webm", { type: "audio/webm" });
      await sendMediaMessage(file, "voice");
      stream.getTracks().forEach(track => track.stop());
    };
    recorder.start();
    setRecordingVoice(true);
    setTimeout(() => {
      if (recorder.state === "recording") {
        recorder.stop();
        setRecordingVoice(false);
      }
    }, 30000);
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setRecordingVoice(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: "image") => {
    const file = e.target.files?.[0];
    if (file) sendMediaMessage(file, type);
    e.target.value = "";
  };

  const handleStickerSelect = (stickerUrl: string) => {
    fetch(stickerUrl)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], "sticker.png", { type: "image/png" });
        sendMediaMessage(file, "sticker");
      });
    setShowStickerPicker(false);
  };

  const openUserProfile = (userId: string) => {
    navigate(`/profile/${userId}`);
  };

  // ---- Enhanced Group Creation ----
  const handleGroupAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Avatar too large (max 2MB)");
        return;
      }
      setGroupAvatarFile(file);
      const preview = URL.createObjectURL(file);
      setGroupAvatarPreview(preview);
    }
  };

  const removeGroupAvatar = () => {
    setGroupAvatarFile(null);
    if (groupAvatarPreview) URL.revokeObjectURL(groupAvatarPreview);
    setGroupAvatarPreview(null);
    if (groupAvatarInputRef.current) groupAvatarInputRef.current.value = "";
  };

  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await apiFetch(`/users/search?q=${encodeURIComponent(query)}`);
      setSearchResults(res.users || []);
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  // Debounced search
  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      if (searchUserQuery) searchUsers(searchUserQuery);
      else setSearchResults([]);
    }, 400);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchUserQuery]);

  const addGroupMember = (member: { id: string; full_name: string; profile_pic?: string }) => {
    if (groupMembers.some(m => m.id === member.id)) return;
    setGroupMembers([...groupMembers, member]);
    setSearchUserQuery("");
    setSearchResults([]);
  };

  const removeGroupMember = (userId: string) => {
    setGroupMembers(groupMembers.filter(m => m.id !== userId));
  };

  const createGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error("Group name is required");
      return;
    }
    if (groupMembers.length === 0) {
      toast.error("Add at least one member");
      return;
    }
    setCreatingGroup(true);
    try {
      let avatarUrl = null;
      if (groupAvatarFile) {
        const formData = new FormData();
        formData.append("avatar", groupAvatarFile);
        const uploadRes = await uploadFile("/groups/upload-avatar", formData);
        avatarUrl = uploadRes.avatarUrl;
      }
      await apiFetch("/groups", {
        method: "POST",
        body: {
          name: newGroupName.trim(),
          description: newGroupDescription.trim(),
          memberIds: groupMembers.map(m => m.id),
          avatar: avatarUrl,
        },
      });
      toast.success("Group created!");
      setShowCreateGroupModal(false);
      // Reset form
      setNewGroupName("");
      setNewGroupDescription("");
      setGroupMembers([]);
      setGroupAvatarFile(null);
      if (groupAvatarPreview) URL.revokeObjectURL(groupAvatarPreview);
      setGroupAvatarPreview(null);
      await fetchGroups();
    } catch (err: any) {
      toast.error(err.message || "Failed to create group");
    } finally {
      setCreatingGroup(false);
    }
  };

  const openGroupChat = (group: Group) => {
    // Placeholder: navigate to group chat detail page or open modal
    toast.info("Group chat feature coming soon");
  };

  // ---- Invite Contacts ----
  const handleInviteContacts = async () => {
    if (!phoneNumbers.trim()) {
      toast.error("Please enter at least one phone number");
      return;
    }
    const numbers = phoneNumbers.split("\n").filter(n => n.trim().length > 0);
    if (numbers.length === 0) {
      toast.error("No valid phone numbers");
      return;
    }
    setSendingInvites(true);
    try {
      await apiFetch("/invite/contacts", {
        method: "POST",
        body: { numbers },
      });
      toast.success(`Invitations sent to ${numbers.length} contact(s)!`);
      setShowInviteModal(false);
      setPhoneNumbers("");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to send invites");
    } finally {
      setSendingInvites(false);
    }
  };

  // ---- Request handlers ----
  const handleAccept = async (reqId: string) => {
    try {
      await apiFetch(`/chat/requests/${reqId}`, { method: "PATCH", body: { status: "accepted" } });
      toast.success("Request accepted");
      fetchRequests();
      fetchConversations();
    } catch {
      toast.error("Failed to accept");
    }
  };

  const handleDecline = async (reqId: string) => {
    try {
      await apiFetch(`/chat/requests/${reqId}`, { method: "PATCH", body: { status: "declined" } });
      toast.success("Request declined");
      fetchRequests();
    } catch {
      toast.error("Failed to decline");
    }
  };

  const handleOpenChat = (conv: ChatConversation) => {
    setSelectedChat(conv);
    setShowChatView(true);
    fetchMessages(conv.id);
    setOtherUserProfilePic(conv.otherProfilePic || null);
    if (!conv.otherProfilePic) fetchProfilePicture(conv.otherUserId).then(pic => setOtherUserProfilePic(pic));
    setOtherUserOnline(computeOnlineStatus(conv.lastMessageTime));
    navigate(`/chat/${conv.id}`, { replace: true });
  };

  const handleBackToChats = () => {
    setShowChatView(false);
    setSelectedChat(null);
    setMessages([]);
    setOtherUserProfilePic(null);
    navigate("/chat", { replace: true });
    fetchConversations();
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  };

  const formatTime = (dateStr: string) => new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const formatEventDate = (dateStr: string) => new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  const getMessageStatusIcon = (status?: string, isOwn?: boolean) => {
    if (!isOwn) return null;
    if (status === "read") return <CheckCheck className="w-3 h-3 text-blue-400" />;
    if (status === "delivered") return <CheckCheck className="w-3 h-3 text-gray-400" />;
    if (status === "sent") return <Check className="w-3 h-3 text-gray-400" />;
    return null;
  };

  const filteredConversations = conversations.filter(c => c.otherName?.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredEvents = events.filter(e => e.title?.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredGroups = groups.filter(g => g.name?.toLowerCase().includes(searchQuery.toLowerCase()));
  const currentUserId = (user as any)?.id;

  // ---- Render Chat View (unchanged) ----
  if (showChatView && selectedChat) {
    return (
      <div className="h-screen flex flex-col bg-black text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[#0b1118] -z-10"></div>
        {/* Chat header */}
        <div className="flex items-center justify-between px-4 py-3 bg-black/80 backdrop-blur-xl border-b border-white/10 sticky top-0 z-50">
          <div className="flex items-center gap-3">
            <button onClick={handleBackToChats} className="p-2 hover:bg-white/10 rounded-full md:hidden">
              <ArrowLeft size={24} />
            </button>
            <button
              onClick={() => openUserProfile(selectedChat.otherUserId)}
              className="relative p-[2px] rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]"
            >
              <div className="bg-black rounded-full p-[2px]">
                <img
                  src={otherUserProfilePic || `https://ui-avatars.com/api/?background=0D8F81&color=fff&name=${selectedChat.otherName}`}
                  className="w-10 h-10 rounded-full object-cover"
                  alt="avatar"
                />
              </div>
              {otherUserOnline && <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-black rounded-full"></span>}
            </button>
            <div>
              <p className="font-bold text-[15px]">{selectedChat.otherName}</p>
              <p className="text-xs text-green-400">{otherUserOnline ? "Online" : "Offline"}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => alert("Video call coming soon")} className="p-2 hover:bg-white/10 rounded-full">
              <Video size={20} />
            </button>
            <button className="p-2 hover:bg-white/10 rounded-full">
              <MoreVertical size={20} />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 custom-scrollbar">
          {messages.map((msg) => {
            const isOwn = msg.sender_id === currentUserId;
            const avatar = isOwn ? currentUserProfilePic : otherUserProfilePic;
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isOwn ? "flex-row-reverse" : "flex-row"} group`}
                onMouseEnter={() => setHoveredMessageId(msg.id)}
                onMouseLeave={() => setHoveredMessageId(null)}
              >
                <button
                  onClick={() => openUserProfile(isOwn ? currentUserId : selectedChat.otherUserId)}
                  className="shrink-0 p-[1.5px] rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]"
                >
                  <div className="bg-black rounded-full p-[1.5px]">
                    <img src={avatar || `https://ui-avatars.com/api/?background=random&name=${isOwn ? "Me" : selectedChat.otherName}`} className="w-8 h-8 rounded-full object-cover" />
                  </div>
                </button>
                <div className="flex flex-col max-w-[70%]">
                  <div className="relative">
                    {msg.media_url ? (
                      msg.media_type === "image" ? (
                        <img src={msg.media_url} className="max-w-[200px] rounded-2xl" alt="media" />
                      ) : msg.media_type === "voice" ? (
                        <audio controls src={msg.media_url} className="w-40 h-8" />
                      ) : msg.media_type === "sticker" ? (
                        <img src={msg.media_url} className="w-24 h-24 object-contain" alt="sticker" />
                      ) : null
                    ) : (
                      <div className={`px-4 py-2 rounded-2xl shadow-md ${isOwn ? "bg-gradient-to-r from-[#0088cc] to-[#00aaff] rounded-br-[4px]" : "bg-gradient-to-r from-[#8a3ab9] via-[#e95950] to-[#fccc63] rounded-bl-[4px]"}`}>
                        <p className="text-[15px]">{msg.message}</p>
                      </div>
                    )}
                    {hoveredMessageId === msg.id && (
                      <button
                        onClick={() => deleteMessage(msg.id)}
                        className={`absolute top-1/2 -translate-y-1/2 bg-black/60 rounded-full p-2 ${isOwn ? "-left-10" : "-right-10"}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className={`flex items-center gap-1 mt-1 px-1 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
                    <span className="text-[10px] text-gray-500">{formatTime(msg.created_at)}</span>
                    {getMessageStatusIcon(msg.status, isOwn)}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="p-4 bg-black/60 backdrop-blur-xl border-t border-white/10">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-[28px] px-4 py-2">
            <button onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="text-gray-400 hover:text-white">
              <Smile size={24} />
            </button>
            <button onClick={() => fileInputRef.current?.click()} className="text-gray-400 hover:text-white">
              <ImageIcon size={24} />
            </button>
            <button
              onMouseDown={startVoiceRecording}
              onMouseUp={stopVoiceRecording}
              className={`text-gray-400 hover:text-white ${recordingVoice ? "text-red-500 animate-pulse" : ""}`}
            >
              <Mic size={24} />
            </button>
            <button onClick={() => setShowStickerPicker(!showStickerPicker)} className="text-gray-400 hover:text-white">
              <Sticker size={24} />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFileSelect(e, "image")} />
            <input
              ref={inputRef}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && sendTextMessage()}
              placeholder="Message..."
              className="flex-1 bg-transparent border-none focus:ring-0 text-[15px] text-white placeholder:text-gray-500 py-2"
            />
            <button
              onClick={sendTextMessage}
              disabled={(!messageInput.trim() && !sending) || sending}
              className={`p-2 rounded-full transition-all ${messageInput.trim() ? "text-[#0088cc] scale-110" : "text-gray-600"}`}
            >
              {sending ? <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent animate-spin rounded-full" /> : <Send size={24} />}
            </button>
          </div>
          {showEmojiPicker && (
            <div ref={emojiPickerRef} className="absolute bottom-24 left-4 z-50">
              {/* @ts-expect-error - theme "dark" is valid */}
              <EmojiPicker theme="dark" onEmojiClick={(e) => setMessageInput(prev => prev + e.emoji)} />
            </div>
          )}
          {showStickerPicker && (
            <div className="absolute bottom-24 left-4 z-50 bg-black rounded-2xl p-2 border border-white/20">
              <div className="grid grid-cols-4 gap-2 p-2">
                {["😀", "😂", "🥰", "😎", "😭", "🔥", "🎉", "❤️"].map((sticker, i) => (
                  <button key={i} onClick={() => handleStickerSelect(`/stickers/${sticker}.png`)} className="text-3xl">
                    {sticker}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---- Main Inbox View ----
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="sticky top-0 z-40 bg-black/90 backdrop-blur-xl border-b border-white/10 px-4 py-4">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-black italic">MESSAGES</h1>
          <div className="flex gap-3">
            <button onClick={() => setShowInviteModal(true)} className="hover:scale-110 transition">
              <InviteIcon size={24} className="text-white" />
            </button>
          </div>
        </div>
        <div className="relative mb-6">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-10 pl-11 pr-4 rounded-[12px] bg-[#262626] text-sm text-white placeholder:text-gray-500 outline-none"
          />
        </div>
        <div className="flex gap-4 border-b border-white/5 overflow-x-auto no-scrollbar">
          {["chats", "requests", "events", "groups"].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t as any)}
              className={`pb-3 text-sm font-bold uppercase tracking-widest relative ${
                tab === t ? "text-white" : "text-gray-500"
              }`}
            >
              {t === "chats" ? "Chats" : t === "requests" ? "Requests" : t === "events" ? "Events" : "Groups"}
              {t === "requests" && requests.length > 0 && (
                <span className="absolute -top-1 -right-4 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {requests.length}
                </span>
              )}
              {tab === t && <div className="absolute bottom-0 left-0 w-full h-[2px] bg-white"></div>}
            </button>
          ))}
        </div>
      </div>

      <div className="px-2 mt-4 pb-24 max-w-3xl mx-auto">
        {/* Chats Tab */}
        {tab === "chats" && (
          loading ? (
            <div className="flex justify-center mt-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white animate-spin rounded-full" /></div>
          ) : filteredConversations.length === 0 ? (
            <div className="text-center mt-20 text-gray-500">No conversations yet</div>
          ) : (
            filteredConversations.map((c) => (
              <button
                key={c.id}
                onClick={() => handleOpenChat(c)}
                className="flex items-center gap-4 w-full p-3 hover:bg-[#121212] rounded-[12px]"
              >
                <div className="relative">
                  <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]">
                    <div className="bg-black rounded-full p-[2px]">
                      <img
                        src={c.otherProfilePic || `https://ui-avatars.com/api/?background=0D8F81&color=fff&name=${c.otherName}`}
                        className="w-14 h-14 rounded-full object-cover"
                      />
                    </div>
                  </div>
                  {computeOnlineStatus(c.lastMessageTime) && <span className="absolute bottom-1 right-1 w-3 h-3 bg-green-500 border-2 border-black rounded-full"></span>}
                </div>
                <div className="flex-1 text-left">
                  <div className="flex justify-between">
                    <p className="font-bold">{c.otherName}</p>
                    <span className="text-xs text-gray-500">{timeAgo(c.lastMessageTime)}</span>
                  </div>
                  <p className={`text-sm truncate ${c.unreadCount > 0 ? "text-white font-bold" : "text-gray-500"}`}>
                    {c.lastMessage || "Start chatting"}
                  </p>
                </div>
                {c.unreadCount > 0 && <div className="w-2 h-2 rounded-full bg-[#0095f6]"></div>}
              </button>
            ))
          )
        )}

        {/* Requests Tab */}
        {tab === "requests" && (
          loadingRequests ? (
            <div className="flex justify-center mt-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white animate-spin rounded-full" /></div>
          ) : requests.length === 0 ? (
            <div className="text-center mt-20 text-gray-500">No requests</div>
          ) : (
            requests.map((req) => (
              <div key={req.id} className="p-4 bg-[#121212] rounded-2xl flex items-center gap-4 mb-2">
                <img src={req.sender_profile_pic || `https://ui-avatars.com/api/?background=random&name=${req.sender_name}`} className="w-12 h-12 rounded-full" />
                <div className="flex-1">
                  <p className="font-bold">{req.sender_name}</p>
                  <p className="text-xs text-gray-500">{timeAgo(req.created_at)}</p>
                </div>
                <button onClick={() => handleAccept(req.id)} className="px-4 py-2 bg-[#0095f6] rounded-lg text-xs font-bold">Accept</button>
                <button onClick={() => handleDecline(req.id)} className="px-4 py-2 bg-[#262626] rounded-lg text-xs font-bold">Decline</button>
              </div>
            ))
          )
        )}

        {/* Events Tab */}
        {tab === "events" && (
          loadingEvents ? (
            <div className="flex justify-center mt-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white animate-spin rounded-full" /></div>
          ) : events.length === 0 ? (
            <div className="text-center mt-20 text-gray-500">You haven't created any events yet</div>
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="p-4 bg-gradient-to-br from-[#1a1a1a] to-black border border-white/5 rounded-2xl mb-3">
                <div className="flex gap-3">
                  <Calendar size={24} className="text-[#ee2a7b]" />
                  <div>
                    <h3 className="font-bold">{ev.title}</h3>
                    <p className="text-sm text-gray-400">{ev.description}</p>
                    <div className="flex gap-3 mt-2 text-xs">
                      <span>📍 {ev.location}</span>
                      <span className="text-[#ee2a7b]">📅 {formatEventDate(ev.event_date)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )
        )}

        {/* Groups Tab */}
        {tab === "groups" && (
          <>
            <div className="mb-4 flex justify-end">
              <button
                onClick={() => setShowCreateGroupModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-red-600 to-pink-600 text-white text-sm font-medium shadow-lg hover:scale-105 transition"
              >
                <Plus size={16} /> Create Group
              </button>
            </div>
            {loadingGroups ? (
              <div className="flex justify-center mt-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white animate-spin rounded-full" /></div>
            ) : filteredGroups.length === 0 ? (
              <div className="text-center mt-20 text-gray-500">No groups yet. Create your first group!</div>
            ) : (
              filteredGroups.map((g) => (
                <button
                  key={g.id}
                  onClick={() => openGroupChat(g)}
                  className="flex items-center gap-4 w-full p-3 hover:bg-[#121212] rounded-[12px]"
                >
                  <div className="relative">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xl font-bold">
                      {g.avatar ? (
                        <img src={g.avatar} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        g.name.charAt(0).toUpperCase()
                      )}
                    </div>
                  </div>
                  <div className="flex-1 text-left">
                    <div className="flex justify-between">
                      <p className="font-bold">{g.name}</p>
                      {g.lastMessageTime && <span className="text-xs text-gray-500">{timeAgo(g.lastMessageTime)}</span>}
                    </div>
                    <p className="text-sm text-gray-400 truncate">{g.lastMessage || "No messages yet"}</p>
                    <p className="text-xs text-gray-500">{g.members.length} members</p>
                  </div>
                  {g.unreadCount > 0 && <div className="w-2 h-2 rounded-full bg-[#0095f6]"></div>}
                </button>
              ))
            )}
          </>
        )}
      </div>

      {/* Enhanced Create Group Modal (Telegram-like style) */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-gradient-to-br from-gray-900 to-black border border-white/20 rounded-2xl w-full max-w-md p-6 relative my-8 shadow-2xl">
            <button
              onClick={() => setShowCreateGroupModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition"
            >
              <X size={20} />
            </button>

            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
                New Group
              </h2>
              <p className="text-xs text-gray-400 mt-1">Create your own space</p>
            </div>

            <div className="space-y-5">
              {/* Group Avatar */}
              <div className="flex justify-center">
                <div className="relative">
                  <div
                    className="w-24 h-24 rounded-full bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center cursor-pointer overflow-hidden shadow-lg ring-2 ring-white/20"
                    onClick={() => groupAvatarInputRef.current?.click()}
                  >
                    {groupAvatarPreview ? (
                      <img src={groupAvatarPreview} className="w-full h-full object-cover" />
                    ) : (
                      <Users size={40} className="text-white" />
                    )}
                  </div>
                  <button
                    onClick={() => groupAvatarInputRef.current?.click()}
                    className="absolute bottom-0 right-0 bg-black/70 rounded-full p-1.5 border border-white/30"
                  >
                    <Camera size={14} className="text-white" />
                  </button>
                  {groupAvatarPreview && (
                    <button
                      onClick={removeGroupAvatar}
                      className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 shadow-lg"
                    >
                      <Trash size={12} className="text-white" />
                    </button>
                  )}
                  <input
                    ref={groupAvatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleGroupAvatarChange}
                  />
                </div>
              </div>

              {/* Group Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Group name *
                </label>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Enter group name"
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={newGroupDescription}
                  onChange={(e) => setNewGroupDescription(e.target.value)}
                  placeholder="What's this group about?"
                  className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all"
                />
              </div>

              {/* Add Members */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Add members *
                </label>
                <div className="relative">
                  <div className="flex items-center gap-2 bg-white/10 rounded-xl px-3 py-2 border border-white/20">
                    <Search size={16} className="text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by name or username"
                      value={searchUserQuery}
                      onChange={(e) => setSearchUserQuery(e.target.value)}
                      className="flex-1 bg-transparent text-white placeholder:text-gray-400 outline-none text-sm"
                    />
                  </div>
                  {searchUserQuery && (
                    <div className="absolute z-10 w-full mt-2 bg-gray-900 border border-white/20 rounded-xl max-h-48 overflow-y-auto shadow-xl">
                      {searching ? (
                        <div className="p-3 text-center text-gray-400">Searching...</div>
                      ) : searchResults.length === 0 ? (
                        <div className="p-3 text-center text-gray-400">No users found</div>
                      ) : (
                        searchResults.map(u => (
                          <button
                            key={u.id}
                            onClick={() => addGroupMember({ id: u.id, full_name: u.full_name, profile_pic: u.profile_pic })}
                            className="w-full px-4 py-2 text-left text-sm text-white hover:bg-white/10 flex items-center gap-3 transition"
                          >
                            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-red-500 to-pink-500 flex items-center justify-center text-white text-xs">
                              {u.full_name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-medium">{u.full_name}</p>
                              <p className="text-xs text-gray-400">@{u.username}</p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Selected Members Chips */}
              {groupMembers.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                    Members ({groupMembers.length})
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {groupMembers.map(m => (
                      <div
                        key={m.id}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-white text-sm"
                      >
                        <div className="w-6 h-6 rounded-full bg-gradient-to-r from-red-500 to-pink-500 flex items-center justify-center text-white text-[10px]">
                          {m.full_name.charAt(0)}
                        </div>
                        <span>{m.full_name}</span>
                        <button
                          onClick={() => removeGroupMember(m.id)}
                          className="text-gray-400 hover:text-red-400 transition"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={createGroup}
                disabled={creatingGroup}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold hover:opacity-90 transition disabled:opacity-50 shadow-lg"
              >
                {creatingGroup ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Creating...
                  </div>
                ) : (
                  "Create Group"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Contacts Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-black border border-white/20 rounded-2xl w-full max-w-md p-6 relative">
            <button
              onClick={() => setShowInviteModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold text-white mb-4">Invite Contacts</h2>
            <p className="text-sm text-gray-400 mb-3">
              Enter phone numbers (one per line) to invite friends to join CampusMatch.
            </p>
            <textarea
              value={phoneNumbers}
              onChange={(e) => setPhoneNumbers(e.target.value)}
              placeholder="+255712345678&#10;+255765432109&#10;..."
              rows={5}
              className="w-full p-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all resize-none"
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => setShowInviteModal(false)}
                className="flex-1 py-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleInviteContacts}
                disabled={sendingInvites}
                className="flex-1 py-2 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold hover:opacity-90 transition disabled:opacity-50"
              >
                {sendingInvites ? "Sending..." : "Send Invites"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
};

export default ChatPage;