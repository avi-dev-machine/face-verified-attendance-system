import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, SignOut, User } from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    const wasHr = user?.role === 'hr';
    logout();
    navigate(wasHr ? '/admin' : '/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 t-header backdrop-blur-xl border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link
          to={
            user
              ? user.role === 'hr'
                ? '/admin/dashboard'
                : '/dashboard'
              : '/'
          }
          className="flex items-center"
        >
          <BrandLogo className="h-9 w-auto" />
        </Link>

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden sm:flex items-center gap-3 mr-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono uppercase tracking-wider t-body neo-inset">
                {user.role === 'hr' ? (
                  <ShieldCheck size={13} weight="fill" />
                ) : (
                  <User size={13} weight="regular" />
                )}
                {user.role === 'hr' ? 'HR Admin' : 'Employee'}
              </span>
              <div className="text-right">
                <p className="text-sm font-medium t-heading leading-tight">
                  {user.name}
                </p>
                <p className="text-[11px] font-mono t-muted">
                  {user.employeeCode} · {user.department}
                </p>
              </div>
            </div>
          )}

          <ThemeToggle />

          {user && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleLogout}
              className="neo-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              <SignOut size={15} weight="regular" />
              <span className="hidden sm:inline">Sign out</span>
            </motion.button>
          )}
        </div>
      </div>
    </header>
  );
}
