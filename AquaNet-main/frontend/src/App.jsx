import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useStore } from "./store/useStore";
import LocationProvider from "./context/LocationProvider";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ZoneDetail from "./pages/ZoneDetail";
import Trips from "./pages/Trips";
import Alerts from "./pages/Alerts";
import Admin from "./pages/Admin";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * ProtectedRoute: verifies JWT via /api/auth/me before allowing access.
 * Shows a loading spinner while verifying. Redirects to login if invalid.
 */
function ProtectedRoute({ children }) {
  const { isAuthenticated, token, fetchCurrentUser, logout } = useStore();
  const [verifying, setVerifying] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const verify = async () => {
      if (!token) {
        if (!cancelled) setVerifying(false);
        return;
      }

      const user = await fetchCurrentUser();
      if (!cancelled) {
        if (!user) logout();
        setVerifying(false);
      }
    };

    verify();
    return () => { cancelled = true; };
  }, [token, fetchCurrentUser, logout]);

  if (verifying) {
    return (
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        minHeight: "100vh", background: "#05080f", color: "#38bdf8",
        fontFamily: "'Outfit', sans-serif", fontSize: "16px", gap: "12px",
      }}>
        <span style={{
          display: "inline-block", width: "24px", height: "24px",
          border: "2px solid rgba(56,189,248,0.3)", borderTopColor: "#38bdf8",
          borderRadius: "50%", animation: "spin 0.6s linear infinite",
        }} />
        Verifying session...
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/" replace />;
  return children;
}

/**
 * AdminRoute: extends ProtectedRoute with role check.
 */
function AdminRoute({ children }) {
  return (
    <ProtectedRoute>
      <AdminRoleGuard>{children}</AdminRoleGuard>
    </ProtectedRoute>
  );
}

function AdminRoleGuard({ children }) {
  const { user } = useStore();
  if (user?.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <LocationProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/zone/:id" element={<ProtectedRoute><ZoneDetail /></ProtectedRoute>} />
            <Route path="/trips" element={<ProtectedRoute><Trips /></ProtectedRoute>} />
            <Route path="/alerts" element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
            <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </LocationProvider>
  );
}
