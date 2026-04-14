import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import BottomNav from "@/components/BottomNav";
import DashboardPage from "@/pages/DashboardPage";
import NearbyPage from "@/pages/NearbyPage";
import ChatPage from "@/pages/ChatPage";
import MatchesPage from "@/pages/MatchesPage";
import EventsPage from "@/pages/EventsPage";
import NotificationsPage from "@/pages/NotificationsPage";
import ProfilePage from "@/pages/ProfilePage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import PreferencesPage from "@/pages/PreferencesPage";
import ChatDetailPage from "@/pages/ChatDetailPage";
import BackendErrorPage from "@/pages/BackendErrorPage";
import NotFound from "@/pages/NotFound";
import MoodRoomsPage from "@/pages/MoodRoomsPage";
import { useEffect } from "react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const AppLayout = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>
    <div className="max-w-lg mx-auto relative bg-black min-h-screen">
      {children}
      <BottomNav />
    </div>
  </ProtectedRoute>
);

// Component to verify user on page load
const UserVerifier = ({ children }: { children: React.ReactNode }) => {
  const { user, refreshProfile, loading } = useAuth();

  useEffect(() => {
    const verifyUser = async () => {
      const token = localStorage.getItem("campusmatch_token");
      const savedUser = localStorage.getItem("user");
      
      console.log("🔐 Verifying user...");
      console.log("🔐 Token exists:", !!token);
      console.log("🔐 Saved user exists:", !!savedUser);
      
      if (token && savedUser) {
        try {
          const parsedSavedUser = JSON.parse(savedUser);
          // Check if current user matches saved user
          if (user && user.id !== parsedSavedUser.id) {
            console.warn("🔐 User mismatch, refreshing profile...");
            await refreshProfile();
          } else if (!user) {
            console.log("🔐 No user in state, refreshing profile...");
            await refreshProfile();
          }
        } catch (error) {
          console.error("🔐 Failed to verify user:", error);
          await refreshProfile();
        }
      } else if (token && !savedUser) {
        console.log("🔐 Token exists but no saved user, refreshing profile...");
        await refreshProfile();
      }
    };
    
    if (!loading) {
      verifyUser();
    }
  }, [user, loading, refreshProfile]);

  return <>{children}</>;
};

const AppRoutes = () => {
  const { backendAvailable, loading } = useAuth();

  if (backendAvailable === false) {
    return <BackendErrorPage />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-red-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <UserVerifier>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/offline" element={<BackendErrorPage />} />
        <Route path="/" element={<AppLayout><DashboardPage /></AppLayout>} />
        <Route path="/nearby" element={<AppLayout><NearbyPage /></AppLayout>} />
        <Route path="/chat" element={<AppLayout><ChatPage /></AppLayout>} />
        <Route path="/matches" element={<AppLayout><MatchesPage /></AppLayout>} />
        <Route path="/events" element={<AppLayout><EventsPage /></AppLayout>} />
        <Route path="/notifications" element={<AppLayout><NotificationsPage /></AppLayout>} />
        <Route path="/chat/:conversationId" element={
          <ProtectedRoute>
            <div className="max-w-lg mx-auto relative bg-black min-h-screen">
              <ChatDetailPage />
            </div>
          </ProtectedRoute>
        } />
        <Route path="/profile" element={<AppLayout><ProfilePage /></AppLayout>} />
        {/* NEW: dynamic profile route for viewing other users */}
        <Route path="/profile/:userId" element={<AppLayout><ProfilePage /></AppLayout>} />
        <Route path="/preferences" element={<AppLayout><PreferencesPage /></AppLayout>} />
        <Route path="/mood-rooms" element={<AppLayout><MoodRoomsPage /></AppLayout>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </UserVerifier>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner richColors position="top-center" />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;