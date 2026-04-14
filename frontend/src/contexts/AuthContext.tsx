// contexts/AuthContext.tsx
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { apiFetch, isBackendNetworkError, removeToken, setToken, getToken } from "@/lib/api";
import { toast } from "sonner";

type Profile = {
  id: string;
  full_name: string;
  username: string;
  email: string;
  user_type: string;
  preference: string;
  sex?: string;
  education_type?: string;
  university_name?: string | null;
  occupation?: string | null;
  age?: number;
  height?: number;
  skin_color?: string | null;
  preference_gender?: string;
  min_age?: number;
  max_age?: number;
  min_height?: number;
  max_height?: number;
  hobbies?: string[];
  bio?: string;
  profile_picture?: string;
  interests?: string[];
  is_vip?: boolean;
};

interface AuthContextType {
  user: Profile | null;
  profile: Profile | null;
  loading: boolean;
  backendAvailable: boolean;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
  setUser: (user: Profile | null) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  backendAvailable: true,
  signOut: () => {},
  refreshProfile: async () => {},
  setUser: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);

  const fetchProfile = async () => {
    const token = getToken();
    console.log("🔐 AuthContext - Fetching profile, token exists:", !!token);
    
    if (!token) {
      console.log("🔐 No token found, user not authenticated");
      setUser(null);
      setLoading(false);
      return;
    }
    
    try {
      console.log("🔐 Fetching user profile from /auth/profile");
      const response = await apiFetch("/auth/profile");
      console.log("🔐 Profile response:", response);
      
      // Handle different response formats
      let userData = null;
      if (response && response.profile) {
        userData = response.profile;
      } else if (response && response.user) {
        userData = response.user;
      } else if (response && response.id) {
        userData = response;
      }
      
      if (userData) {
        setUser(userData);
        // Also save to localStorage for persistence
        localStorage.setItem("user", JSON.stringify(userData));
        console.log("🔐 User set successfully:", userData.full_name);
      } else {
        console.log("🔐 No user data in response");
        setUser(null);
        localStorage.removeItem("user");
      }
      setBackendAvailable(true);
    } catch (error: any) {
      console.error("🔐 Error fetching profile:", error);
      
      if (isBackendNetworkError(error)) {
        console.log("🔐 Backend network error - setting backendAvailable to false");
        setBackendAvailable(false);
      } else if (error.message?.includes("Session expired") || error.message?.includes("401")) {
        console.log("🔐 Session expired - removing token");
        removeToken();
        localStorage.removeItem("user");
        setUser(null);
      }
      setUser(null);
    }
  };

  const refreshProfile = async () => {
    console.log("🔐 Refreshing profile...");
    await fetchProfile();
  };

  useEffect(() => {
    // Try to load user from localStorage first
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);
        console.log("🔐 Loaded user from localStorage:", parsedUser.full_name);
      } catch (e) {
        console.error("Failed to parse saved user:", e);
      }
    }
    
    // Then fetch fresh data from server
    fetchProfile().finally(() => {
      setLoading(false);
      console.log("🔐 AuthProvider loading complete");
    });
  }, []);

  const signOut = () => {
    console.log("🔐 Signing out - removing token and user");
    removeToken();
    localStorage.removeItem("user");
    setUser(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        profile: user, 
        loading, 
        backendAvailable, 
        signOut, 
        refreshProfile, 
        setUser 
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};