import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, GraduationCap, Home, Globe } from "lucide-react";
import { apiFetch, isBackendNetworkError, setToken } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import belloImage from "../../images/bello.jpg"; // Same background image as login

const RegisterPage = () => {
  const navigate = useNavigate();
  const { refreshProfile, setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    sex: "other" as "male" | "female" | "other",
    educationType: "student" as "student" | "non_student",
    universityName: "",
    occupation: "",
    userType: "student" as "student" | "local",
    preference: "anyone" as "students_only" | "locals_only" | "anyone",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.fullName.trim()) e.fullName = "Full name is required";
    if (!form.username.trim()) e.username = "Username is required";
    else if (form.username.length < 3) e.username = "Username must be at least 3 characters";
    else if (!/^[a-zA-Z0-9_]+$/.test(form.username)) e.username = "Only letters, numbers, underscores";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Invalid email";
    if (!form.password) e.password = "Password is required";
    else if (form.password.length < 8) e.password = "At least 8 characters";
    else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password))
      e.password = "Must include uppercase, lowercase, and number";
    if (form.password !== form.confirmPassword) e.confirmPassword = "Passwords don't match";
    if (!form.sex) e.sex = "Sex selection is required";
    if (!form.educationType) e.educationType = "Education type is required";
    if (form.educationType === "student" && !form.universityName.trim()) {
      e.universityName = "University or school is required for students";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);

    try {
      const response = await apiFetch("/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          username: form.username.trim().toLowerCase(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          sex: form.sex,
          educationType: form.educationType,
          universityName: form.educationType === "student" ? form.universityName.trim() : null,
          occupation: form.educationType === "non_student" ? form.occupation.trim() : null,
          userType: form.userType,
          preference: form.preference,
        }),
      });
      setToken(response.token);
      setUser(response.profile);
      await refreshProfile();
      toast.success("Account created! Welcome to CampusMatch 🎉");
      navigate("/preferences", { replace: true });
    } catch (err: any) {
      if (isBackendNetworkError(err)) {
        navigate("/offline");
        return;
      }
      if (err.message.includes("already registered")) {
        setErrors({ email: "This email or username is already registered" });
      } else {
        toast.error(err.message || "Registration failed");
      }
    } finally {
      setLoading(false);
    }
  };

  const update = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: "" }));
  };

  const userTypes = [
    { value: "student", label: "Student", emoji: "🎓", icon: GraduationCap },
    { value: "local", label: "Local (Mtaani)", emoji: "🏘️", icon: Home },
  ];

  const preferences = [
    { value: "students_only", label: "Students only", icon: GraduationCap },
    { value: "locals_only", label: "Locals only", icon: Home },
    { value: "anyone", label: "Anyone", icon: Globe },
  ];

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4 py-8 relative overflow-hidden">
      {/* Subtle animated grain / noise texture for Korean dark aesthetic */}
      <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(circle_at_20%_30%,rgba(255,70,70,0.08)_0px,transparent_1px)] bg-[length:24px_24px]"></div>

      {/* Main container */}
      <div className="w-full max-w-[400px] z-10 relative">
        {/* Image card wrapper - form INSIDE the image bottom area */}
        <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-red-900/20 border border-red-900/30">
          {/* Background image */}
          <img
            src={belloImage}
            alt="CampusMatch Register"
            className="w-full h-auto object-cover block"
          />

          {/* Register form positioned INSIDE the image (bottom area overlay) */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent backdrop-blur-md pt-10 pb-6 px-5 rounded-t-3xl border-t border-red-500/40 shadow-[0_-8px_30px_rgba(0,0,0,0.5)] max-h-[85%] overflow-y-auto custom-scroll">
            {/* Logo / Brand */}
            <div className="text-center mb-4">
              <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-red-300 bg-clip-text text-transparent">
                Campus<span className="text-red-500">Match</span>
              </h1>
              <p className="text-[10px] text-gray-400 mt-1 tracking-wide">Create your account ✦</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {/* Full Name */}
              <div>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => update("fullName", e.target.value)}
                  placeholder="Full Name"
                  maxLength={100}
                  className="w-full h-10 px-4 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                />
                {errors.fullName && <p className="text-xs text-red-400 mt-1 ml-3">{errors.fullName}</p>}
              </div>

              {/* Username */}
              <div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">@</span>
                  <input
                    type="text"
                    value={form.username}
                    onChange={(e) => update("username", e.target.value.toLowerCase())}
                    placeholder="username"
                    maxLength={30}
                    className="w-full h-10 pl-8 pr-4 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                  />
                </div>
                {errors.username && <p className="text-xs text-red-400 mt-1 ml-3">{errors.username}</p>}
              </div>

              {/* Email */}
              <div>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder="Email"
                  maxLength={255}
                  className="w-full h-10 px-4 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                />
                {errors.email && <p className="text-xs text-red-400 mt-1 ml-3">{errors.email}</p>}
              </div>

              {/* Password */}
              <div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => update("password", e.target.value)}
                    placeholder="Password"
                    maxLength={128}
                    className="w-full h-10 px-4 pr-12 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-400 transition"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-400 mt-1 ml-3">{errors.password}</p>}
              </div>

              {/* Confirm Password */}
              <div>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    value={form.confirmPassword}
                    onChange={(e) => update("confirmPassword", e.target.value)}
                    placeholder="Confirm Password"
                    maxLength={128}
                    className="w-full h-10 px-4 pr-12 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-400 transition"
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.confirmPassword && <p className="text-xs text-red-400 mt-1 ml-3">{errors.confirmPassword}</p>}
              </div>

              {/* Sex Selection */}
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2 ml-1">Sex</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                    { value: "other", label: "Other" },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => update("sex", option.value)}
                      className={`py-2.5 rounded-full border text-sm transition-all ${
                        form.sex === option.value
                          ? "border-red-500 bg-red-500/20 text-red-400"
                          : "border-white/20 bg-white/5 text-gray-300 hover:border-red-500/50 hover:bg-red-500/10"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                {errors.sex && <p className="text-xs text-red-400 mt-1 ml-1">{errors.sex}</p>}
              </div>

              {/* Education Type Selection */}
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2 ml-1">Education type</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: "student", label: "Student" },
                    { value: "non_student", label: "Non-student" },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => update("educationType", option.value)}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-full border text-sm transition-all ${
                        form.educationType === option.value
                          ? "border-red-500 bg-red-500/20 text-red-400"
                          : "border-white/20 bg-white/5 text-gray-300 hover:border-red-500/50 hover:bg-red-500/10"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                {errors.educationType && <p className="text-xs text-red-400 mt-1 ml-1">{errors.educationType}</p>}
              </div>

              {/* University or Occupation */}
              <div>
                <input
                  type="text"
                  value={form.educationType === "student" ? form.universityName : form.occupation}
                  onChange={(e) => update(form.educationType === "student" ? "universityName" : "occupation", e.target.value)}
                  placeholder={form.educationType === "student" ? "University / School" : "Occupation (optional)"}
                  maxLength={100}
                  className="w-full h-10 px-4 rounded-full bg-white/10 border border-white/20 text-white placeholder:text-gray-400 focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none transition-all text-sm backdrop-blur-sm"
                />
                {errors.universityName && <p className="text-xs text-red-400 mt-1 ml-3">{errors.universityName}</p>}
              </div>

              {/* User Type Selection */}
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2 ml-1">I am a</p>
                <div className="grid grid-cols-2 gap-2">
                  {userTypes.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => update("userType", t.value)}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-full border transition-all text-sm ${
                        form.userType === t.value
                          ? "border-red-500 bg-red-500/20 text-red-400"
                          : "border-white/20 bg-white/5 text-gray-300 hover:border-red-500/50 hover:bg-red-500/10"
                      }`}
                    >
                      <span className="text-base">{t.emoji}</span>
                      <span className="text-xs font-medium">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preference Selection */}
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2 ml-1">Match with</p>
                <div className="grid grid-cols-3 gap-2">
                  {preferences.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => update("preference", p.value)}
                      className={`flex flex-col items-center gap-1 py-2 px-2 rounded-full border transition-all ${
                        form.preference === p.value
                          ? "border-red-500 bg-red-500/20 text-red-400"
                          : "border-white/20 bg-white/5 text-gray-300 hover:border-red-500/50 hover:bg-red-500/10"
                      }`}
                    >
                      <p.icon size={14} />
                      <span className="text-[9px] font-medium text-center leading-tight">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit Button - Instagram style gradient */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-full bg-gradient-to-r from-red-600 to-rose-600 text-white font-semibold text-sm hover:from-red-500 hover:to-rose-500 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97] shadow-lg shadow-red-500/25 mt-2"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Creating account...
                  </span>
                ) : (
                  "Create Account"
                )}
              </button>

              {/* Login link */}
              <p className="text-center text-xs text-gray-400 pt-1">
                Already have an account?{" "}
                <Link to="/login" className="text-red-500 font-medium hover:text-red-400 transition hover:underline">
                  Sign in
                </Link>
              </p>
            </form>
          </div>
        </div>

        {/* Subtle footer note - Korean inspired */}
        <p className="text-center text-[10px] text-gray-600 mt-4 tracking-wide">
          ✦ 🅽🅴🅳🆈 🅺🅷🅰🅽 🥀 ✦
        </p>
      </div>

      {/* Custom scrollbar styles for the form area */}
      <style>{`
        .custom-scroll::-webkit-scrollbar {
          width: 3px;
        }
        .custom-scroll::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.05);
          border-radius: 10px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,70,70,0.5);
          border-radius: 10px;
        }
        .custom-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255,70,70,0.8);
        }
      `}</style>
    </div>
  );
};

export default RegisterPage;