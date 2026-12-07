import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultPathByRole, canAccessPath } from "../utils/rbac";

export default function ProtectedRoute({ children }) {
  const { currentUser, loading } = useAuth() || {};
  const location = useLocation();

  if (loading) {
    return null;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!canAccessPath(currentUser.role, location.pathname)) {
    return <Navigate to={getDefaultPathByRole(currentUser.role)} replace />;
  }

  return children;
}
