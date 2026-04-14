import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { apiFetch, setToken, getToken, removeToken } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import belloImage from "../../images/moon.jpg";

const LoginPage = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!identifier.trim() || !password) {
      setError("Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      // 🔥 CRITICAL: Clear ALL old user data before login
      console.log("🔐 Clearing all old user data...");
      removeToken();
      localStorage.removeItem("user");
      localStorage.removeItem("userId");
      localStorage.removeItem("campusmatch_token");
      sessionStorage.clear();
      
      console.log("🔐 Attempting login with:", { identifier: identifier.trim() });
      
      const response = await apiFetch("/auth/login", {
        method: "POST",
        body: { identifier: identifier.trim(), password },
      });
      
      console.log("🔐 Login response:", response);
      
      // Check if token exists in response
      if (!response.token) {
        console.error("🔐 No token in response:", response);
        throw new Error("No token received from server");
      }
      
      console.log("🔐 Token received, length:", response.token.length);
      
      // Save token using setToken function
      setToken(response.token);
      console.log("🔐 Token saved to localStorage");
      
      // Verify token was saved
      const savedToken = getToken();
      console.log("🔐 Verified token in localStorage:", savedToken ? `Yes (${savedToken.substring(0, 50)}...)` : "NOT FOUND");
      
      if (!savedToken) {
        throw new Error("Token was not saved properly");
      }
      
      // Save user data if available
      if (response.user) {
        localStorage.setItem("user", JSON.stringify(response.user));
        localStorage.setItem("userId", response.user.id);
        console.log("🔐 User data saved to localStorage, ID:", response.user.id);
      } else if (response.profile) {
        localStorage.setItem("user", JSON.stringify(response.profile));
        localStorage.setItem("userId", response.profile.id);
        console.log("🔐 Profile data saved to localStorage, ID:", response.profile.id);
      }
      
      // Wait a moment for token to be available
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Refresh profile after setting token
      console.log("🔐 Refreshing profile...");
      await refreshProfile();
      console.log("🔐 Profile refresh complete");
      
      toast.success("Welcome back! 👋");
      navigate("/");
    } catch (err: any) {
      console.error("🔐 Login error details:", err);
      // Show more specific error message
      if (err.message?.includes("401") || err.message?.includes("unauthorized")) {
        setError("Invalid email/username or password");
      } else if (err.message?.includes("network") || err.message?.includes("fetch") || err.message?.includes("Backend unreachable")) {
        setError("Network error. Please check if backend server is running on port 4000.");
      } else if (err.message?.includes("JSON")) {
        setError("Server response error. Please try again later.");
      } else if (err.message?.includes("token")) {
        setError("Authentication error. Please try again.");
      } else {
        setError(err.message || "Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4 relative overflow-hidden">
      {/* Subtle animated grain / noise texture */}
      <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(circle_at_20%_30%,rgba(255,70,70,0.08)_0px,transparent_1px)] bg-[length:24px_24px]"></div>
      
      <div className="w-full max-w-[400px] z-10 relative">
        <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-red-900/20 border border-red-900/30">
          <img
            src={belloImage}
            alt="CampusMatch"
            className="w-full h-auto object-cover block"
          />
          
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent backdrop-blur-md pt-14 pb-8 px-6 rounded-t-3xl border-t border-red-500/40 shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
            <div className="text-center mb-5">
              <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-red-300 bg-clip-text text-transparent">
                Campus<span className="text-red-500">Match</span>
              </h1>
              <p className="text-[11px] text-gray-400 mt-1 tracking-wide">Connect with your campus community</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <div className="relative">
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => { setIdentifier(e.target.value); setError(""); }}
                  placeholder="Username or email"
                  maxLength={255}
                  className="w-full h-11 px-4 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                />
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  placeholder="Password"
                  maxLength={128}
                  className="w-full h-11 px-4 pr-12 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-400 transition"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-full bg-gradient-to-r from-red-600 to-rose-600 text-white font-semibold text-sm hover:from-red-500 hover:to-rose-500 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97] shadow-lg shadow-red-500/25"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Signing in...
                  </span>
                ) : (
                  "Log In"
                )}
              </button>

              <p className="text-center text-xs text-gray-400">
                Don't have an account?{" "}
                <Link to="/register" className="text-red-500 font-medium hover:text-red-400 transition hover:underline">
                  Sign up
                </Link>
              </p>
            </form>
          </div>
        </div>
        
        <p className="text-center text-[10px] text-gray-600 mt-4 tracking-wide">
          ✦ 🅽🅴🅳🆈 🅺🅷🅰🅽🥀 ✦
        </p>
      </div>
    </div>
  );
};

export default LoginPage;