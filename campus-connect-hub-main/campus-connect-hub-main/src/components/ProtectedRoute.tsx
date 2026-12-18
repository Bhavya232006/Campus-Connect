import { Navigate } from "react-router-dom";
import { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { UserRole } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { user, role, loading } = useAuth();

  /* ⏳ WAIT until auth is restored */
  if (loading) {
    return <div className="p-6 text-center">Loading...</div>;
  }

  /* ❌ NOT LOGGED IN */
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  /* ❌ ROLE NOT ALLOWED */
  if (allowedRoles && role && !allowedRoles.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }

  /* ✅ ACCESS GRANTED */
  return <>{children}</>;
};

export default ProtectedRoute;
