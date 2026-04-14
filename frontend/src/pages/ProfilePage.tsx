import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Settings, Shield, Star, ChevronRight, Bell, Eye, LogOut, Pencil, Camera, X, Lock, Flag, ArrowLeft, MessageCircle, Save, Edit2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";

interface ProfileData {
  id: string;
  full_name: string;
  username: string;
  email?: string;
  bio?: string;
  profile_pic?: string | null;
  interests?: string[];
  user_type?: string;
  preference?: string;
  is_vip?: boolean;
  vip_until?: string;
}

const ProfilePage = () => {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [requestStatus, setRequestStatus] = useState<"none" | "pending" | "accepted">("none");
  
  // Edit states (only for own profile)
  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [editingBio, setEditingBio] = useState(false);
  const [bio, setBio] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  
  // Modals (only for own profile)
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [blockUserId, setBlockUserId] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  // Check connection status with target user (only for other profiles)
  const checkConnectionStatus = async (targetUserId: string) => {
    try {
      const res = await apiFetch("/chat/conversations");
      const conversations = res.conversations || [];
      const conv = conversations.find((c: any) => c.otherUserId === targetUserId);
      if (conv) {
        setConversationId(conv.id);
        setRequestStatus("accepted");
        return;
      }
      const requestsRes = await apiFetch("/chat/requests");
      const requests = requestsRes.requests || [];
      const pending = requests.find((r: any) => r.sender_id === targetUserId && r.status === "pending");
      if (pending) {
        setRequestStatus("pending");
      } else {
        setRequestStatus("none");
      }
    } catch (error) {
      console.error("Failed to check connection status", error);
    }
  };

  // Fetch profile data
  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        let targetId = userId;
        if (!targetId) {
          if (currentUser) targetId = currentUser.id;
          else return;
        }
        const isOwn = targetId === currentUser?.id;
        setIsOwnProfile(isOwn);
        
        if (isOwn) {
          setProfile(currentUser as ProfileData);
          setFullName(currentUser?.full_name || "");
          setUsername(currentUser?.username || "");
          setBio(currentUser?.bio || "");
        } else {
          const res = await apiFetch(`/user/${targetId}/profile`);
          setProfile(res);
          setBio(res.bio || "");
          await checkConnectionStatus(targetId);
        }
      } catch (error) {
        console.error("Failed to load profile", error);
        toast.error("Could not load profile");
        navigate("/");
      } finally {
        setLoading(false);
      }
    };
    if (currentUser) fetchProfile();
  }, [userId, currentUser, navigate]);

  // Handle own profile picture preview
  useEffect(() => {
    if (!selectedPhoto) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedPhoto);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedPhoto]);

  // ---- Own profile actions ----
  const handleSaveProfile = async () => {
    if (!isOwnProfile || !profile) return;
    // Basic validation
    if (!fullName.trim()) {
      toast.error("Full name is required");
      return;
    }
    if (!username.trim()) {
      toast.error("Username is required");
      return;
    }
    if (username !== profile.username && !/^[a-zA-Z0-9_]+$/.test(username)) {
      toast.error("Username can only contain letters, numbers, and underscores");
      return;
    }
    try {
      await apiFetch("/auth/profile", {
        method: "PUT",
        body: { full_name: fullName.trim(), username: username.trim().toLowerCase() },
      });
      toast.success("Profile updated!");
      await refreshProfile();
      setProfile(prev => ({ ...prev!, full_name: fullName.trim(), username: username.trim().toLowerCase() }));
      setEditingProfile(false);
    } catch (error: any) {
      if (error.message?.includes("username already taken")) {
        toast.error("Username is already taken");
      } else {
        toast.error(error.message || "Failed to update profile");
      }
    }
  };

  const handleSaveBio = async () => {
    if (!isOwnProfile || !profile) return;
    try {
      await apiFetch("/auth/profile", { method: "PUT", body: { bio } });
      toast.success("Bio updated!");
      await refreshProfile();
      setProfile(prev => ({ ...prev!, bio }));
      setEditingBio(false);
    } catch (error) {
      toast.error("Failed to update bio");
    }
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image too large. Max 5MB.");
      return;
    }
    setSelectedPhoto(file);
  };

  const handleUploadPhoto = async () => {
    if (!selectedPhoto || !isOwnProfile) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("picture", selectedPhoto);
    try {
      await apiFetch("/auth/profile/picture", { method: "POST", body: formData });
      toast.success("Profile photo uploaded!");
      setSelectedPhoto(null);
      await refreshProfile();
      setProfile(prev => ({ ...prev!, profile_pic: (prev as any)?.profile_pic }));
    } catch (error) {
      toast.error("Failed to upload profile photo");
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      toast.error("Please fill in all fields");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setChangingPassword(true);
    try {
      await apiFetch("/auth/change-password", { method: "POST", body: { oldPassword, newPassword } });
      toast.success("Password changed successfully!");
      setShowPasswordModal(false);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast.error(error.message || "Failed to change password");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleBlockReport = async () => {
    if (!blockUserId) {
      toast.error("Please enter a user ID or username");
      return;
    }
    setSubmittingReport(true);
    try {
      await apiFetch("/user/block", { method: "POST", body: { userId: blockUserId, reason: reportReason || undefined } });
      toast.success("User blocked and reported");
      setShowBlockModal(false);
      setBlockUserId("");
      setReportReason("");
    } catch (error: any) {
      toast.error(error.message || "Failed to block/report user");
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleSendChatRequest = async () => {
    if (!profile) return;
    if (requestStatus === "accepted" && conversationId) {
      navigate(`/chat/${conversationId}`);
      return;
    }
    if (requestStatus === "pending") {
      toast.info("Chat request already sent. Waiting for response.");
      return;
    }
    try {
      await apiFetch("/chat/requests", { method: "POST", body: { receiverId: profile.id } });
      toast.success(`Chat request sent to ${profile.full_name}!`);
      setRequestStatus("pending");
    } catch (error: any) {
      toast.error(error.message || "Could not send request");
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return <div className="min-h-screen bg-black text-white p-4">User not found</div>;
  }

  const userTypeLabel = profile.user_type === "student" ? "🎓 Student" : "🏘️ Local";
  const prefLabel = {
    students_only: "Students only",
    locals_only: "Locals only",
    anyone: "Anyone 🌍",
  }[profile.preference || "anyone"];
  const vipLabel = profile.is_vip
    ? profile.vip_until
      ? `VIP until ${new Date(profile.vip_until).toLocaleDateString()}`
      : "VIP member"
    : "Regular member";
  const profilePicUrl = profile.profile_pic || null;

  return (
    <div className="min-h-screen pb-24 bg-black">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-black/80 backdrop-blur-md border-b border-red-500/20 px-5 py-4 flex items-center gap-3">
        {!isOwnProfile && (
          <button onClick={() => navigate(-1)} className="text-white">
            <ArrowLeft size={20} />
          </button>
        )}
        <h1 className="text-xl font-bold bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent flex-1">
          {isOwnProfile ? "Profile" : profile.full_name}
        </h1>
        {isOwnProfile && (
          <button className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition">
            <Settings size={18} className="text-white" />
          </button>
        )}
      </div>

      <div className="px-4 pt-5 space-y-4">
        {/* Profile Card */}
        <div className="flex items-start gap-4 p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
          <div className="relative w-[72px] h-[72px] rounded-full overflow-hidden bg-white/10 ring-2 ring-red-500 ring-offset-2 ring-offset-black">
            {previewUrl ? (
              <img src={previewUrl} alt="Preview" className="object-cover w-full h-full" />
            ) : profilePicUrl ? (
              <img src={profilePicUrl} alt="Profile" className="object-cover w-full h-full" />
            ) : (
              <div className="flex items-center justify-center w-full h-full text-2xl font-bold text-white">
                {profile.full_name?.charAt(0)?.toUpperCase() || "?"}
              </div>
            )}
            {isOwnProfile && (
              <label htmlFor="profilePhotoUpload" className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white cursor-pointer hover:bg-red-600 transition">
                <Camera size={12} />
              </label>
            )}
          </div>

          <div className="flex-1">
            {isOwnProfile && editingProfile ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-white text-sm"
                />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  placeholder="Username"
                  className="w-full px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-white text-sm"
                />
                <div className="flex gap-2 mt-1">
                  <button onClick={handleSaveProfile} className="px-2 py-1 text-xs rounded-lg bg-green-600 text-white">Save</button>
                  <button onClick={() => setEditingProfile(false)} className="px-2 py-1 text-xs rounded-lg bg-white/10 text-gray-300">Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-white">{profile.full_name}</h2>
                  {profile.is_vip && <Star size={18} className="text-yellow-400 fill-yellow-400" />}
                  {isOwnProfile && (
                    <button onClick={() => setEditingProfile(true)} className="text-red-400 hover:text-red-300">
                      <Edit2 size={14} />
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">@{profile.username}</p>
                <p className="text-xs text-gray-400 mt-0.5">{userTypeLabel} · {prefLabel}</p>
                <p className="text-xs text-gray-500 mt-1">{vipLabel}</p>
              </>
            )}
          </div>
        </div>

        {/* Photo upload (only for own profile) */}
        {isOwnProfile && (
          <div className="grid gap-2">
            <input id="profilePhotoUpload" type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
            <label htmlFor="profilePhotoUpload" className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-white/20 bg-white/5 text-white text-sm cursor-pointer hover:border-red-500/50 hover:bg-white/10 transition-all">
              {profilePicUrl || selectedPhoto ? "Change profile photo" : "Upload profile photo"}
            </label>
            {selectedPhoto && (
              <button onClick={handleUploadPhoto} disabled={uploading} className="inline-flex items-center justify-center px-4 py-3 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white text-sm font-medium hover:opacity-90 transition-all disabled:opacity-50">
                {uploading ? "Uploading..." : "Save photo"}
              </button>
            )}
          </div>
        )}

        {/* Bio Section */}
        <div className="px-0">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Bio</p>
            {isOwnProfile && (
              <button onClick={() => setEditingBio(!editingBio)} className="text-red-400 hover:text-red-300 transition">
                <Pencil size={14} />
              </button>
            )}
          </div>
          {editingBio ? (
            <div className="space-y-2">
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={200}
                className="w-full p-3 rounded-xl bg-white/10 border border-white/20 text-white text-sm resize-none h-20 outline-none focus:ring-1 focus:ring-red-500/50"
                placeholder="Tell people about yourself..."
              />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setEditingBio(false)} className="px-3 py-1.5 text-xs rounded-lg bg-white/10 text-gray-300 hover:bg-white/20 transition">Cancel</button>
                <button onClick={handleSaveBio} className="px-3 py-1.5 text-xs rounded-lg bg-gradient-to-r from-red-600 to-pink-600 text-white hover:opacity-90 transition">Save</button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-300 p-3 rounded-xl bg-white/5 border border-white/10">
              {profile.bio || (isOwnProfile ? "No bio yet. Tap the pencil to add one!" : "This user hasn't written a bio yet.")}
            </p>
          )}
        </div>

        {/* Interests */}
        <div className="px-0">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Interests</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.interests && profile.interests.length > 0 ? (
              profile.interests.map((i) => (
                <span key={i} className="text-xs px-3 py-1.5 rounded-full bg-white/10 text-gray-300">{i}</span>
              ))
            ) : (
              <p className="text-xs text-gray-500">No interests added yet</p>
            )}
          </div>
        </div>

        {/* Action button for other user's profile */}
        {!isOwnProfile && (
          <div className="mt-4">
            <button
              onClick={handleSendChatRequest}
              disabled={requestStatus === "pending"}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <MessageCircle size={18} />
              {requestStatus === "accepted" ? "Open Chat" : requestStatus === "pending" ? "Request Pending" : "Send Message"}
            </button>
          </div>
        )}

        {/* Quick Links (only for own profile) – removed Notifications */}
        {isOwnProfile && (
          <>
            <div className="px-0 mt-5 grid gap-3">
              <button onClick={() => navigate("/events")} className="w-full text-left px-4 py-4 rounded-2xl bg-white/5 border border-white/10 hover:border-red-500/50 transition-colors">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-white">Campus events</p>
                    <p className="text-xs text-gray-400">Browse events, RSVP, and meet people nearby</p>
                  </div>
                  <ChevronRight size={18} className="text-gray-400" />
                </div>
              </button>
            </div>

            <div className="px-0 mt-5 space-y-1">
              <button onClick={() => setShowPasswordModal(true)} className="flex items-center gap-3 w-full p-3.5 rounded-xl hover:bg-white/5 transition-colors text-gray-300">
                <Lock size={18} />
                <span className="text-sm font-medium flex-1 text-left">Change Password</span>
                <ChevronRight size={16} className="text-gray-500" />
              </button>
              <button onClick={() => setShowBlockModal(true)} className="flex items-center gap-3 w-full p-3.5 rounded-xl hover:bg-white/5 transition-colors text-gray-300">
                <Flag size={18} />
                <span className="text-sm font-medium flex-1 text-left">Block / Report User</span>
                <ChevronRight size={16} className="text-gray-500" />
              </button>
              <button onClick={handleLogout} className="flex items-center gap-3 w-full p-3.5 rounded-xl hover:bg-white/5 transition-colors text-red-400">
                <LogOut size={18} />
                <span className="text-sm font-medium flex-1 text-left">Log Out</span>
                <ChevronRight size={16} className="text-gray-500" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Change Password Modal (only for own profile) */}
      {isOwnProfile && showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-black border border-white/20 rounded-2xl w-full max-w-md p-6 relative">
            <button onClick={() => setShowPasswordModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={20} /></button>
            <h2 className="text-xl font-bold text-white mb-4">Change Password</h2>
            <div className="space-y-4">
              <input type="password" placeholder="Current password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all" />
              <input type="password" placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all" />
              <input type="password" placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all" />
              <button onClick={handleChangePassword} disabled={changingPassword} className="w-full h-12 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold hover:opacity-90 transition disabled:opacity-50">
                {changingPassword ? "Changing..." : "Change Password"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Block/Report Modal (only for own profile) */}
      {isOwnProfile && showBlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-black border border-white/20 rounded-2xl w-full max-w-md p-6 relative">
            <button onClick={() => setShowBlockModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={20} /></button>
            <h2 className="text-xl font-bold text-white mb-4">Block / Report User</h2>
            <div className="space-y-4">
              <input type="text" placeholder="User ID or username" value={blockUserId} onChange={(e) => setBlockUserId(e.target.value)} className="w-full h-12 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all" />
              <textarea placeholder="Reason (optional)" value={reportReason} onChange={(e) => setReportReason(e.target.value)} rows={3} className="w-full p-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all resize-none" />
              <button onClick={handleBlockReport} disabled={submittingReport} className="w-full h-12 rounded-xl bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold hover:opacity-90 transition disabled:opacity-50">
                {submittingReport ? "Submitting..." : "Block & Report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;