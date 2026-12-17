import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Buildings,
  EnvelopeSimple,
  LockSimple,
  User,
  WarningCircle,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import ThemeToggle from '../components/ThemeToggle';

const DEPARTMENTS = [
  'Engineering',
  'Operations',
  'Product',
  'Design',
  'Finance',
  'Security',
  'Support',
  'General',
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: 'Engineering',
    shiftStart: '21:00',
    shiftEnd: '06:00',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          'Registration failed.'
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
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium t-muted hover:opacity-80 transition-opacity"
          >
            <ArrowLeft size={14} />
            Back
          </Link>
          <ThemeToggle />
        </div>

        <div className="mb-6">
          <BrandLogo className="h-9 w-auto mb-5" />
          <h1 className="text-xl font-semibold t-heading tracking-tight">
            Create employee account
          </h1>
          <p className="text-sm t-muted mt-1">
            Includes 20 annual paid leaves and automatic employee ID assignment.
          </p>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl t-alert-red text-xs">
            <WarningCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
              Full Name
            </label>
            <div className="relative">
              <User size={16} className="text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Jane Doe"
                className="neo-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
              Work Email
            </label>
            <div className="relative">
              <EnvelopeSimple size={16} className="text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="jane@innereye.com"
                className="neo-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
              Password
            </label>
            <div className="relative">
              <LockSimple size={16} className="text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Min. 6 characters"
                className="neo-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
                required
                minLength={6}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
              Department
            </label>
            <div className="relative">
              <Buildings size={16} className="text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <select
                name="department"
                value={form.department}
                onChange={handleChange}
                className="neo-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} className="bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Shift Start
              </label>
              <input
                type="time"
                name="shiftStart"
                value={form.shiftStart}
                onChange={handleChange}
                className="neo-input w-full px-3 py-2 rounded-xl text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
                Shift End
              </label>
              <input
                type="time"
                name="shiftEnd"
                value={form.shiftEnd}
                onChange={handleChange}
                className="neo-input w-full px-3 py-2 rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={submitting}
            className="neo-btn-white w-full py-2.5 px-4 rounded-xl font-semibold text-sm disabled:opacity-50 mt-2"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </motion.button>
        </form>

        <p className="mt-6 text-center text-xs t-muted">
          Already registered?{' '}
          <Link
            to="/login"
            className="font-medium t-heading underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
