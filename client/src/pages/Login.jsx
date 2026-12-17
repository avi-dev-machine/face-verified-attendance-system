import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  EnvelopeSimple,
  LockSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import ThemeToggle from '../components/ThemeToggle';

export default function Login() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      if (user.role === 'hr') {
        logout();
        setError('Use the dedicated HR administration route for admin accounts.');
        return;
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          'Invalid email or password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen mono-canvas flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md neo-card p-8"
      >
        <div className="flex items-center justify-between mb-7">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium t-muted hover:opacity-80 transition-opacity"
          >
            <ArrowLeft size={14} />
            Back
          </Link>
          <ThemeToggle />
        </div>

        <div className="mb-7">
          <BrandLogo className="h-9 w-auto mb-5" />
          <h1 className="text-xl font-semibold t-heading tracking-tight">
            Employee sign in
          </h1>
          <p className="text-sm t-muted mt-1">
            Sign in with your assigned work credentials.
          </p>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl t-alert-red text-xs"
          >
            <WarningCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
              Work Email
            </label>
            <div className="relative">
              <EnvelopeSimple
                size={16}
                className="text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="emp01@innereye.com"
                className="neo-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <LockSimple
                size={16}
                className="text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="neo-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
                required
              />
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={submitting}
            className="neo-btn-white w-full py-2.5 px-4 rounded-xl font-semibold text-sm disabled:opacity-50 mt-2"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </motion.button>
        </form>

        <p className="mt-7 text-center text-xs t-muted">
          Need an account?{' '}
          <Link
            to="/register"
            className="font-medium t-heading underline underline-offset-4"
          >
            Register
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
