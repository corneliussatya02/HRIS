import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultPathByRole, canAccessPath } from "../utils/rbac";

const AUTHENTICATED_ONLY_PATHS = ["/profil"];

function isAuthenticatedOnlyPath(pathname) {
  return AUTHENTICATED_ONLY_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export default function ProtectedRoute({ children }) {
  const { currentUser, loading } = useAuth() || {};
  const location = useLocation();

  if (loading) {
    return null;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const hasAccess =
    isAuthenticatedOnlyPath(location.pathname) ||
    canAccessPath(currentUser.role, location.pathname);

  if (!hasAccess) {
    return <Navigate to={getDefaultPathByRole(currentUser.role)} replace />;
  }

  return children;
}
