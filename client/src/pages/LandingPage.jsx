import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChartBar,
  Clock,
  Fingerprint,
  LockKey,
  Moon,
  Scan,
  Sun,
  Wallet,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import ColorBends from '../components/ColorBends';
import ThemeToggle from '../components/ThemeToggle';

const ease = [0.16, 1, 0.3, 1];

const bentoContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.16 },
  },
};

const bentoItem = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease },
  },
};

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen mono-canvas relative overflow-hidden">
      {/* Minimal Top Navigation — No Admin Links */}
      <header className="relative z-20 border-b t-header backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <BrandLogo className="h-9 w-auto" />
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <Link to={user.role === 'hr' ? '/admin/dashboard' : '/dashboard'}>
                <motion.span
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="neo-btn-white inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold"
                >
                  Workspace
                  <ArrowRight size={14} weight="bold" />
                </motion.span>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <motion.span
                    whileTap={{ scale: 0.97 }}
                    className="px-3.5 py-2 text-xs font-medium t-body hover:opacity-80 transition-opacity"
                  >
                    Sign in
                  </motion.span>
                </Link>
                <Link to="/register">
                  <motion.span
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="neo-btn-white inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold"
                  >
                    Get started
                    <ArrowRight size={13} weight="bold" />
                  </motion.span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section with Interactive Three.js ColorBends WebGL Canvas */}
      <section className="relative overflow-hidden border-b t-border">
        <div className="absolute inset-0 z-0 t-shader-wrap pointer-events-none">
          <ColorBends
            colors={['#ff5c7a', '#8a5cff', '#00ffd1']}
            rotation={90}
            speed={0.2}
            scale={1}
            frequency={1}
            warpStrength={1}
            mouseInfluence={1}
            noise={0.56}
            parallax={1.95}
            iterations={2}
            intensity={2}
            bandWidth={4.5}
            transparent
            autoRotate={0}
          />
        </div>

        {/* Contrast Vignette controlled strictly by html.dark CSS variable */}
        <div className="pointer-events-none absolute inset-0 z-[1] t-hero-veil" />

        <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-24 sm:pt-32 pb-24 sm:pb-28">
          <div className="max-w-2xl">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease }}
              className="text-[11px] font-mono uppercase tracking-[0.2em] t-body mb-5"
            >
              Workforce Attendance OS
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.06, ease }}
              className="text-5xl sm:text-7xl font-semibold tracking-tightest leading-[0.98] t-heading"
            >
              Every shift.
              <br />
              Verified.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.14, ease }}
              className="mt-6 text-base sm:text-lg t-body leading-relaxed max-w-md"
            >
              Face-ID check-in, real-time shift hours, and automated leave
              accounting for 24/7 teams.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22, ease }}
              className="mt-9 flex flex-wrap items-center gap-3.5"
            >
              <Link to="/login">
                <motion.span
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="neo-btn-white inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold"
                >
                  Sign in
                  <ArrowRight size={15} weight="bold" />
                </motion.span>
              </Link>
              <Link to="/register">
                <motion.span
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="neo-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium"
                >
                  Register
                </motion.span>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Architectural Monochrome Bento Grid */}
      <main className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <motion.div
          variants={bentoContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          {/* Panel 01: Shift Windows */}
          <motion.div
            variants={bentoItem}
            whileHover={{ y: -2 }}
            className="md:col-span-7 neo-card p-7 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.14em] t-muted">
                  01 / Shifts
                </span>
                <h2 className="text-xl font-semibold t-heading tracking-tight mt-2">
                  Night &amp; morning, synchronized.
                </h2>
                <p className="text-sm t-body mt-1.5 max-w-md">
                  UTC server timestamps and compound index locks prevent
                  duplicate daily check-ins.
                </p>
              </div>
              <div className="neo-inset p-2.5 rounded-xl t-icon shrink-0">
                <Clock size={20} weight="light" />
              </div>
            </div>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="neo-inset rounded-xl p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase t-muted">
                  <Moon size={13} />
                  Night
                </div>
                <p className="text-base font-mono font-medium t-heading mt-1.5">
                  21:00–06:00
                </p>
              </div>
              <div className="neo-inset rounded-xl p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase t-muted">
                  <Sun size={13} />
                  Morning
                </div>
                <p className="text-base font-mono font-medium t-heading mt-1.5">
                  09:00–18:00
                </p>
              </div>
              <div className="neo-inset rounded-xl p-4">
                <div className="text-[11px] font-mono uppercase t-muted">
                  Grace
                </div>
                <p className="text-base font-mono font-medium t-heading mt-1.5">
                  15 min
                </p>
              </div>
            </div>
          </motion.div>

          {/* Panel 02: Leave Accounting Rules */}
          <motion.div
            variants={bentoItem}
            whileHover={{ y: -2 }}
            className="md:col-span-5 neo-card p-7 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.14em] t-muted">
                  02 / Policy
                </span>
                <h2 className="text-xl font-semibold t-heading tracking-tight mt-2">
                  Automated deductions.
                </h2>
              </div>
              <div className="neo-inset p-2.5 rounded-xl t-icon">
                <Wallet size={20} weight="light" />
              </div>
            </div>

            <div className="mt-6 space-y-2.5 font-mono text-xs">
              <div className="neo-inset rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="t-heading font-medium">≥ 8.00 hrs</span>
                <span className="t-muted">Present · 0.0d</span>
              </div>
              <div className="neo-inset rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="t-heading font-medium">4.00 – 7.99 hrs</span>
                <span className="t-muted">Half-Day · -0.5d</span>
              </div>
              <div className="neo-inset rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="t-heading font-medium">&lt; 4.00 hrs</span>
                <span className="t-muted">Absent · -1.0d</span>
              </div>
            </div>
          </motion.div>

          {/* Panel 03: Biometrics */}
          <motion.div
            variants={bentoItem}
            whileHover={{ y: -2 }}
            className="md:col-span-4 neo-card p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="neo-inset p-2.5 rounded-xl t-icon">
                <Scan size={20} weight="light" />
              </div>
              <span className="text-[11px] font-mono t-muted">128-D</span>
            </div>
            <h3 className="text-base font-semibold t-heading">
              Face-ID check-in
            </h3>
            <p className="text-sm t-body mt-1">
              One-time photo enrollment. Live camera verification on shift start.
            </p>
          </motion.div>

          {/* Panel 04: Security */}
          <motion.div
            variants={bentoItem}
            whileHover={{ y: -2 }}
            className="md:col-span-4 neo-card p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="neo-inset p-2.5 rounded-xl t-icon">
                <LockKey size={20} weight="light" />
              </div>
              <span className="text-[11px] font-mono t-muted">RBAC</span>
            </div>
            <h3 className="text-base font-semibold t-heading">
              Isolated access
            </h3>
            <p className="text-sm t-body mt-1">
              Signed JWT auth, bcrypt hashing, and separated admin controls.
            </p>
          </motion.div>

          {/* Panel 05: Audit */}
          <motion.div
            variants={bentoItem}
            whileHover={{ y: -2 }}
            className="md:col-span-4 neo-card p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="neo-inset p-2.5 rounded-xl t-icon">
                <ChartBar size={20} weight="light" />
              </div>
              <span className="text-[11px] font-mono t-muted">LEDGER</span>
            </div>
            <h3 className="text-base font-semibold t-heading">
              Auditable balances
            </h3>
            <p className="text-sm t-body mt-1">
              Every deduction and override logged with instant reconciliation.
            </p>
          </motion.div>
        </motion.div>
      </main>

      <footer className="relative z-10 border-t t-border py-8">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex items-center justify-between text-xs t-muted">
          <div className="flex items-center gap-2">
            <Fingerprint size={14} weight="light" />
            <span>Inner Eye Consultancy Services LLP</span>
          </div>
          <span className="font-mono text-[11px]">Attendance OS</span>
        </div>
      </footer>
    </div>
  );
}
