import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarBlank,
  Camera,
  CheckCircle,
  Clock,
  Moon,
  Scan,
  ShieldCheck,
  SignOut,
  Sun,
  Timer,
  Wallet,
  Warning,
} from '@phosphor-icons/react';
import axiosClient from '../api/axiosClient';
import FaceCheckInModal from '../components/FaceCheckInModal';
import FaceEnrollModal from '../components/FaceEnrollModal';
import Navbar from '../components/Navbar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

function formatTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatElapsed(checkInIso, nowMs) {
  if (!checkInIso) return '00:00:00';
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(checkInIso).getTime()) / 1000)
  );
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function EmployeeDashboard() {
  const { user, setUser, recentTransactions, refreshUser } = useAuth();

  const currentMonthDefault = new Date().toISOString().slice(0, 7);
  const [todayRecord, setTodayRecord] = useState(null);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState({
    totalHours: 0,
    daysPresent: 0,
    daysLate: 0,
    halfDays: 0,
    daysAbsent: 0,
    totalLeavesDeducted: 0,
  });

  const [monthFilter, setMonthFilter] = useState(currentMonthDefault);
  const [statusFilter, setStatusFilter] = useState('All');
  const [notes, setNotes] = useState('');
  const [now, setNow] = useState(new Date());
  const [actionLoading, setActionLoading] = useState(false);
  const [pulseEffect, setPulseEffect] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchToday = useCallback(async () => {
    try {
      const { data } = await axiosClient.get('/attendance/today');
      setTodayRecord(data.attendance);
    } catch (err) {
      console.error('Failed to fetch today attendance:', err);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const params = {};
      if (monthFilter) params.month = monthFilter;
      if (statusFilter && statusFilter !== 'All') params.status = statusFilter;

      const { data } = await axiosClient.get('/attendance/history', { params });
      setHistory(data.records || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  }, [monthFilter, statusFilter]);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const triggerPulse = (kind) => {
    setPulseEffect(kind);
    setTimeout(() => setPulseEffect(null), 1000);
  };

  const handleFaceEnrollSuccess = (updatedUser) => {
    setUser(updatedUser);
    setFeedback({
      type: 'success',
      message: 'Face ID enrolled. Ready for biometric check-in.',
    });
  };

  const handleFaceCheckInSuccess = (data) => {
    setTodayRecord(data.attendance);
    setNotes('');
    triggerPulse('in');
    setFeedback({ type: 'success', message: data.message });
    fetchHistory();
  };

  const handleCheckInClick = () => {
    setFeedback({ type: '', message: '' });
    if (!user?.faceEnrolled) {
      setEnrollModalOpen(true);
      return;
    }
    setScanModalOpen(true);
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    setFeedback({ type: '', message: '' });
    try {
      const payload = notes.trim() ? { notes } : {};
      const { data } = await axiosClient.post('/attendance/check-out', payload);
      setTodayRecord(data.attendance);
      if (data.user) setUser(data.user);
      setNotes('');
      triggerPulse('out');
      setFeedback({ type: 'success', message: data.message });
      fetchHistory();
      refreshUser();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Check-out failed',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const isCheckedIn = Boolean(todayRecord && !todayRecord.checkOutTime);
  const isCompletedToday = Boolean(todayRecord && todayRecord.checkOutTime);
  const isNightShift = user?.shiftType === 'Night';

  const elapsedHours = isCheckedIn
    ? Math.max(
        0,
        (now.getTime() - new Date(todayRecord.checkInTime).getTime()) / 3600000
      )
    : todayRecord?.workingHours || 0;
  const shiftProgressPct = Math.min(100, Math.round((elapsedHours / 8) * 100));

  return (
    <div className="min-h-screen mono-canvas">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3"
        >
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500">
              Employee Workspace
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold t-heading tracking-tight mt-1">
              {user?.name}
            </h2>
            <div className="flex items-center gap-2.5 mt-1.5 text-xs t-muted">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md neo-inset t-body font-mono">
                {isNightShift ? <Moon size={13} /> : <Sun size={13} />}
                {isNightShift ? 'Night' : 'Morning'}
              </span>
              <span className="font-mono text-zinc-500">
                {user?.shiftStart || '09:00'}–{user?.shiftEnd || '18:00'} · 15m grace
              </span>
            </div>
          </div>
          <div className="neo-inset px-3.5 py-2 rounded-xl text-xs font-mono text-zinc-400 self-start sm:self-auto">
            {now.toLocaleDateString(undefined, {
              weekday: 'short',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </div>
        </motion.div>

        {/* Face-ID Enrollment Prompt Banner */}
        {user && !user.faceEnrolled && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="neo-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-2"
            style={{ borderLeftColor: 'var(--text-heading)' }}
          >
            <div className="flex items-center gap-3.5">
              <div className="neo-inset p-2.5 rounded-xl t-icon shrink-0">
                <Scan size={22} weight="light" />
              </div>
              <div>
                <h3 className="text-sm font-semibold t-heading">
                  Face ID setup required
                </h3>
                <p className="text-xs t-body mt-0.5">
                  Upload a front-facing photo or capture via webcam before
                  checking in.
                </p>
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => setEnrollModalOpen(true)}
              className="neo-btn-white px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Camera size={15} weight="bold" />
              Enroll Face ID
            </motion.button>
          </motion.div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Wallet}
            label="Leave Balance"
            value={`${user?.leaveBalance ?? 20}d`}
            subtext="Annual paid allocation"
            delay={0.04}
          />
          <StatCard
            icon={Clock}
            label="Hours Logged"
            value={`${summary.totalHours}h`}
            subtext={`Period ${monthFilter}`}
            delay={0.08}
          />
          <StatCard
            icon={CheckCircle}
            label="Present / Late"
            value={`${summary.daysPresent + summary.daysLate}`}
            subtext={`${summary.daysPresent} on-time · ${summary.daysLate} late`}
            delay={0.12}
          />
          <StatCard
            icon={Warning}
            label="Short / Absent"
            value={`${summary.halfDays + summary.daysAbsent}`}
            subtext={`${summary.totalLeavesDeducted}d deducted`}
            delay={0.16}
          />
        </div>

        {/* Main Bento: 8-Col Attendance Terminal + 4-Col Leave Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-8 neo-card p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden"
          >
            <AnimatePresence>
              {pulseEffect && (
                <motion.div
                  initial={{ opacity: 0.25, scale: 0.4 }}
                  animate={{ opacity: 0, scale: 2.2 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.85, ease: 'easeOut' }}
                  className={`pointer-events-none absolute inset-0 m-auto h-64 w-64 rounded-full ${
                    pulseEffect === 'in' ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
              )}
            </AnimatePresence>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b t-border">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] t-muted">
                    Shift Terminal
                  </span>
                  {user?.faceEnrolled ? (
                    <button
                      type="button"
                      onClick={() => setEnrollModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono t-alert-green hover:opacity-85 transition-opacity"
                    >
                      <ShieldCheck size={13} weight="fill" />
                      Face ID Active · Update
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEnrollModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono neo-inset t-body hover:opacity-85 transition-opacity"
                    >
                      <Scan size={13} />
                      Not Enrolled
                    </button>
                  )}
                </div>
                <p className="text-3xl sm:text-4xl font-semibold t-heading tracking-tight mt-2 font-mono tabular-nums">
                  {now.toLocaleTimeString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {user?.profilePhoto && (
                  <img
                    src={user.profilePhoto}
                    alt={user.name}
                    className="h-10 w-10 rounded-xl object-cover border border-white/15"
                  />
                )}
                <StatusBadge
                  status={todayRecord ? todayRecord.status : 'Not Checked In'}
                />
              </div>
            </div>

            <AnimatePresence>
              {feedback.message && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className={`mt-4 px-4 py-2.5 rounded-xl text-xs font-medium ${
                    feedback.type === 'success' ? 't-alert-green' : 't-alert-red'
                  }`}
                >
                  {feedback.message}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-5">
              <div className="neo-inset rounded-xl p-4">
                <p className="text-[11px] font-mono uppercase t-muted">
                  Check-In
                </p>
                <p className="text-base font-mono font-medium t-heading mt-1.5 tabular-nums">
                  {formatTime(todayRecord?.checkInTime)}
                </p>
              </div>
              <div className="neo-inset rounded-xl p-4">
                <p className="text-[11px] font-mono uppercase t-muted">
                  Check-Out
                </p>
                <p className="text-base font-mono font-medium t-heading mt-1.5 tabular-nums">
                  {formatTime(todayRecord?.checkOutTime)}
                </p>
              </div>
              <div className="neo-inset rounded-xl p-4">
                <p className="text-[11px] font-mono uppercase t-muted flex items-center gap-1.5">
                  <Timer size={13} />
                  {isCheckedIn ? 'Elapsed' : 'Duration'}
                </p>
                <p className="text-base font-mono font-medium t-heading mt-1.5 tabular-nums">
                  {isCheckedIn
                    ? formatElapsed(todayRecord.checkInTime, now.getTime())
                    : `${todayRecord?.workingHours ?? 0} hrs`}
                </p>
              </div>
            </div>

            {/* 8-Hour Target Progress */}
            <div className="mb-5">
              <div className="flex items-center justify-between text-xs font-mono t-muted mb-1.5">
                <span>8.00h shift progress</span>
                <span
                  style={{
                    color:
                      shiftProgressPct >= 100
                        ? 'var(--green-text)'
                        : 'var(--text-heading)',
                  }}
                >
                  {shiftProgressPct}%
                </span>
              </div>
              <div className="neo-inset h-2 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${shiftProgressPct}%` }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor:
                      shiftProgressPct >= 100 ? '#10b981' : 'var(--progress-bar)',
                  }}
                />
              </div>
            </div>

            {/* Note + Check-In / Check-Out Action */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isCompletedToday}
                placeholder={
                  isCompletedToday
                    ? 'Shift closed'
                    : 'Optional shift note...'
                }
                className="neo-input flex-1 px-3.5 py-2.5 rounded-xl text-sm disabled:opacity-50"
              />

              {!todayRecord && (
                <div className="relative">
                  {user?.faceEnrolled && (
                    <span className="pointer-events-none absolute inset-0 rounded-xl bg-emerald-500/25 animate-pulse-ring" />
                  )}
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleCheckInClick}
                    disabled={actionLoading}
                    className={`${
                      user?.faceEnrolled ? 'neo-btn-green' : 'neo-btn-white'
                    } relative w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm disabled:opacity-50`}
                  >
                    <Scan size={16} weight="bold" />
                    {user?.faceEnrolled
                      ? 'Check in with Face ID'
                      : 'Enroll Face ID'}
                  </motion.button>
                </div>
              )}

              {isCheckedIn && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleCheckOut}
                  disabled={actionLoading}
                  className="neo-btn-red w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm disabled:opacity-50"
                >
                  <SignOut size={16} weight="bold" />
                  {actionLoading ? 'Checking out...' : 'Check out'}
                </motion.button>
              )}

              {isCompletedToday && (
                <span className="t-alert-green inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-medium text-xs font-mono">
                  <CheckCircle size={15} weight="fill" />
                  Completed
                </span>
              )}
            </div>

            <p className="mt-4 text-[11px] font-mono text-zinc-600">
              ≥8h Present (0d) · 4–7.99h Half-Day (-0.5d) · &lt;4h Absent (-1.0d)
            </p>
          </motion.div>

          {/* Leave Ledger */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4 neo-card p-6 flex flex-col"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-semibold t-heading">Leave Ledger</h3>
              <span className="neo-inset px-2 py-0.5 rounded-md text-[11px] font-mono t-body">
                {user?.leaveBalance ?? 20}d
              </span>
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Recent adjustments and deductions
            </p>

            {recentTransactions.length === 0 ? (
              <div className="flex-1 neo-inset rounded-xl flex items-center justify-center text-center p-6 text-xs text-zinc-600 font-mono">
                No transactions recorded.
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1">
                {recentTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="neo-inset rounded-xl p-3 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-medium t-heading leading-snug">
                        {tx.reason}
                      </p>
                      <p className="text-[11px] font-mono t-muted mt-1">
                        {tx.date}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                        tx.days < 0 ? 't-alert-red' : 't-alert-green'
                      }`}
                    >
                      {tx.days > 0 ? `+${tx.days}` : tx.days}d
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        {/* Attendance History */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.26, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="neo-card overflow-hidden"
        >
          <div className="p-5 sm:p-6 border-b t-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <CalendarBlank size={18} weight="light" className="t-icon" />
              <h3 className="text-sm font-semibold t-heading">
                Attendance Log
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="neo-input px-3 py-1.5 rounded-lg text-xs font-mono"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="neo-input px-3 py-1.5 rounded-lg text-xs"
              >
                <option value="All">All statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Half-Day">Half-Day</option>
                <option value="Absent">Absent</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b t-border text-[11px] font-mono uppercase tracking-wider t-muted">
                  <th className="py-3.5 px-6">Date</th>
                  <th className="py-3.5 px-6">Check-In</th>
                  <th className="py-3.5 px-6">Check-Out</th>
                  <th className="py-3.5 px-6">Hours</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6">Deducted</th>
                  <th className="py-3.5 px-6">Notes</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {history.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-xs font-mono t-muted"
                    >
                      No records for selected filter.
                    </td>
                  </tr>
                ) : (
                  history.map((rec) => (
                    <tr
                      key={rec.id}
                      className="t-row border-b t-border transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-medium t-heading">
                        {rec.date}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs t-body tabular-nums">
                        {formatTime(rec.checkInTime)}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs t-body tabular-nums">
                        {formatTime(rec.checkOutTime)}
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs t-heading">
                        {rec.workingHours}h
                      </td>
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={rec.status} />
                          {rec.faceVerified && (
                            <span
                              title={`Face verified (${rec.faceConfidence ?? 95}%)`}
                              className="inline-flex items-center text-emerald-600 dark:text-emerald-400"
                            >
                              <ShieldCheck size={15} weight="fill" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 font-mono text-xs">
                        {rec.leaveDeducted > 0 ? (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            -{rec.leaveDeducted}d
                          </span>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-600">0</span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-xs text-zinc-500 max-w-xs truncate">
                        {rec.notes || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </main>

      <FaceEnrollModal
        isOpen={enrollModalOpen}
        onClose={() => setEnrollModalOpen(false)}
        onSuccess={handleFaceEnrollSuccess}
      />

      <FaceCheckInModal
        isOpen={scanModalOpen}
        notes={notes}
        onClose={() => setScanModalOpen(false)}
        onSuccess={handleFaceCheckInSuccess}
      />
    </div>
  );
}
