import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingSpinner from "./LoadingSpinner";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <LoadingSpinner label="Checking your session..." className="min-h-[60vh]" />
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto mt-16 card-surface p-8 text-center">
        <h2 className="text-xl font-bold text-rose-400">Access Restricted</h2>
        <p className="text-slate-300 mt-2 text-sm">
          Your role (<span className="font-mono text-teal-400">{user.role}</span>) does
          not have permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}
