import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Pages for logged-in users. Optional roles, e.g. <ProtectedRoute roles={['admin']} />
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="container muted">Loading…</p>;

  if (!user) {
    // Remember where they wanted to go, so login can send them back
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/tickets" replace />;
  }

  return <Outlet />;
}

// Pages only for logged-out users (login, register)
export function GuestRoute() {
  const { user, loading } = useAuth();

  if (loading) return <p className="container muted">Loading…</p>;
  if (user) return <Navigate to="/tickets" replace />;

  return <Outlet />;
}