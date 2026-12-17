import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({
  children,
  allowedRoles,
  redirectTo = '/login',
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center mono-canvas">
        <div className="neo-card px-8 py-6 flex flex-col items-center gap-3">
          <div className="h-7 w-7 rounded-full border-2 border-zinc-200 border-t-transparent animate-spin" />
          <p className="text-xs font-mono uppercase tracking-widest text-zinc-500">
            Loading
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={redirectTo} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'hr' ? '/admin/dashboard' : '/dashboard'}
        replace
      />
    );
  }

  return children;
}
