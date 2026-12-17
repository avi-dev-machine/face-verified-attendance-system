import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle,
  Clock,
  MagnifyingGlass,
  Moon,
  PencilSimple,
  Scan,
  SlidersHorizontal,
  Sun,
  UserCheck,
  Users,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import axiosClient from '../api/axiosClient';
import Navbar from '../components/Navbar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useTheme } from '../context/ThemeContext';

function formatTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function HRDashboard() {
  const { isDark } = useTheme();
  const chartTooltip = {
    borderRadius: '10px',
    border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(9,9,11,0.12)',
    backgroundColor: isDark ? '#0b0b0d' : '#ffffff',
    color: isDark ? '#f4f4f5' : '#09090b',
    fontSize: '12px',
    fontFamily: '"JetBrains Mono", monospace',
  };
  const gridStroke = isDark ? '#1e1e22' : '#e4e4e7';
  const axisStroke = isDark ? '#27272a' : '#d4d4d8';
  const shiftColors = isDark ? ['#f4f4f5', '#52525b'] : ['#18181b', '#a1a1aa'];
  const statusColors = isDark
    ? ['#10b981', '#d4d4d8', '#71717a', '#e11d48']
    : ['#10b981', '#27272a', '#a1a1aa', '#e11d48'];
  const primaryBarColor = isDark ? '#e4e4e7' : '#18181b';
  const secondaryBarColor = isDark ? '#52525b' : '#a1a1aa';

  const [activeTab, setActiveTab] = useState('attendance');
  const [stats, setStats] = useState({
    totalEmployees: 0,
    checkedInToday: 0,
    presentToday: 0,
    lateToday: 0,
    halfDayToday: 0,
    absentToday: 0,
    onLeaveToday: 0,
    nightShiftCount: 0,
    morningShiftCount: 0,
    faceEnrolledCount: 0,
    avgLeaveBalance: 20,
    avgWorkingHours: 0,
  });
  const [trend, setTrend] = useState([]);
  const [shiftBreakdown, setShiftBreakdown] = useState([]);
  const [departmentBreakdown, setDepartmentBreakdown] = useState([]);
  const [statusBreakdown, setStatusBreakdown] = useState([]);

  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [dateFilter, setDateFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [shiftFilter, setShiftFilter] = useState('All');
  const [checkInFilter, setCheckInFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingRecord, setEditingRecord] = useState(null);
  const [overrideForm, setOverrideForm] = useState({
    status: 'Present',
    workingHours: 8,
    notes: '',
  });
  const [adjustingEmp, setAdjustingEmp] = useState(null);
  const [leaveForm, setLeaveForm] = useState({ days: 1, reason: '' });
  const [toast, setToast] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast({ type: '', message: '' }), 4000);
  };

  const fetchStats = useCallback(async () => {
    try {
      const { data } = await axiosClient.get('/hr/dashboard-stats');
      setStats(data.stats);
      setTrend(data.trend || []);
      setShiftBreakdown(data.shiftBreakdown || []);
      setDepartmentBreakdown(data.departmentBreakdown || []);
      setStatusBreakdown(data.statusBreakdown || []);
    } catch (err) {
      console.error('Failed to fetch dashboard stats:', err);
    }
  }, []);

  const fetchEmployees = useCallback(async () => {
    try {
      const params = {};
      if (deptFilter !== 'All') params.department = deptFilter;
      if (shiftFilter !== 'All') params.shift = shiftFilter;
      if (checkInFilter !== 'All') params.checkInStatus = checkInFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const { data } = await axiosClient.get('/hr/employees', { params });
      setEmployees(data.employees || []);
      if (data.departments?.length) setDepartments(data.departments);
    } catch (err) {
      console.error('Failed to fetch employees:', err);
    }
  }, [deptFilter, shiftFilter, checkInFilter, searchQuery]);

  const fetchAttendance = useCallback(async () => {
    try {
      const params = {};
      if (dateFilter) params.date = dateFilter;
      if (deptFilter !== 'All') params.department = deptFilter;
      if (shiftFilter !== 'All') params.shift = shiftFilter;
      if (statusFilter !== 'All') params.status = statusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const { data } = await axiosClient.get('/hr/attendance', { params });
      setAttendanceLogs(data.records || []);
    } catch (err) {
      console.error('Failed to fetch attendance logs:', err);
    }
  }, [dateFilter, deptFilter, shiftFilter, statusFilter, searchQuery]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const openEditModal = (rec) => {
    setEditingRecord(rec);
    setOverrideForm({
      status: rec.status,
      workingHours: rec.workingHours,
      notes: rec.notes || '',
    });
  };

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSaving(true);
    try {
      await axiosClient.patch(`/hr/attendance/${editingRecord.id}`, {
        status: overrideForm.status,
        workingHours: Number(overrideForm.workingHours),
        notes: overrideForm.notes,
      });
      setEditingRecord(null);
      showToast('success', 'Attendance updated and leave balance reconciled.');
      fetchAttendance();
      fetchStats();
      fetchEmployees();
    } catch (err) {
      showToast(
        'error',
        err.response?.data?.detail || 'Failed to update record'
      );
    } finally {
      setSaving(false);
    }
  };

  const openLeaveModal = (emp) => {
    setAdjustingEmp(emp);
    setLeaveForm({ days: 1, reason: '' });
  };

  const handleSaveLeaveAdjust = async (e) => {
    e.preventDefault();
    if (!adjustingEmp) return;
    setSaving(true);
    try {
      await axiosClient.post(`/hr/employees/${adjustingEmp.id}/leave-adjust`, {
        days: Number(leaveForm.days),
        reason: leaveForm.reason,
      });
      setAdjustingEmp(null);
      showToast('success', `Leave balance updated for ${adjustingEmp.name}.`);
      fetchEmployees();
      fetchStats();
    } catch (err) {
      showToast(
        'error',
        err.response?.data?.detail || 'Failed to adjust leave balance'
      );
    } finally {
      setSaving(false);
    }
  };

  const attendanceRate =
    stats.totalEmployees > 0
      ? Math.round((stats.checkedInToday / stats.totalEmployees) * 100)
      : 0;

  return (
    <div className="min-h-screen mono-canvas">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500">
              HR Administration
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold t-heading tracking-tight mt-1">
              Operations Overview
            </h2>
          </div>
          <AnimatePresence>
            {toast.message && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium ${
                  toast.type === 'success' ? 't-alert-green' : 't-alert-red'
                }`}
              >
                {toast.type === 'success' ? (
                  <CheckCircle size={15} weight="fill" />
                ) : (
                  <WarningCircle size={15} weight="fill" />
                )}
                {toast.message}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Users}
            label="Workforce"
            value={stats.totalEmployees}
            subtext={`${stats.nightShiftCount} night · ${stats.morningShiftCount} morning`}
            delay={0.04}
          />
          <StatCard
            icon={UserCheck}
            label="Checked In Today"
            value={`${stats.checkedInToday}/${stats.totalEmployees}`}
            subtext={`${attendanceRate}% active · ${stats.presentToday} on-time`}
            delay={0.08}
          />
          <StatCard
            icon={Scan}
            label="Face ID Enrolled"
            value={`${stats.faceEnrolledCount}/${stats.totalEmployees}`}
            subtext={`Avg leave pool ${stats.avgLeaveBalance}d`}
            delay={0.12}
          />
          <StatCard
            icon={Clock}
            label="Avg Shift Duration"
            value={`${stats.avgWorkingHours}h`}
            subtext={`${stats.lateToday} late · ${stats.absentToday} pending`}
            delay={0.16}
          />
        </div>

        {/* Analytics Row 1: 7-Day Trend + Shift Allocation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-8 neo-card p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold t-heading">
                  7-Day Attendance Distribution
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Daily headcount across status categories
                </p>
              </div>
              <span className="text-[11px] font-mono text-zinc-500">
                LAST 7 DAYS
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={trend}
                  margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="2 4" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#71717a', fontFamily: '"JetBrains Mono"' }}
                    axisLine={{ stroke: axisStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#71717a', fontFamily: '"JetBrains Mono"' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={chartTooltip} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: '"JetBrains Mono"' }} />
                  <Bar dataKey="Present" fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Late" fill={primaryBarColor} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="HalfDay" name="Half-Day" fill={secondaryBarColor} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Absent" fill="#e11d48" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4 neo-card p-6 flex flex-col justify-between"
          >
            <div>
              <h3 className="text-sm font-semibold t-heading">
                Shift Allocation
              </h3>
              <p className="text-xs t-muted mt-0.5">
                Night vs. Morning roster split
              </p>
            </div>

            <div className="h-48 w-full relative my-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={shiftBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={74}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {shiftBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={shiftColors[idx % shiftColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chartTooltip} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-mono font-semibold t-heading tabular-nums">
                  {stats.totalEmployees}
                </span>
                <span className="text-[10px] font-mono uppercase tracking-widest t-muted">
                  Total
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="neo-inset rounded-xl p-3 flex items-center justify-between">
                <span className="text-xs t-body flex items-center gap-1.5">
                  <Moon size={13} className="t-icon" />
                  Night
                </span>
                <span className="text-sm font-mono font-semibold t-heading">
                  {stats.nightShiftCount}
                </span>
              </div>
              <div className="neo-inset rounded-xl p-3 flex items-center justify-between">
                <span className="text-xs t-body flex items-center gap-1.5">
                  <Sun size={13} className="t-muted" />
                  Morning
                </span>
                <span className="text-sm font-mono font-semibold t-body">
                  {stats.morningShiftCount}
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Analytics Row 2: Department Headcount & Hours + Avg Hours & Status Mix */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 neo-card p-6"
          >
            <div className="mb-4">
              <h3 className="text-sm font-semibold t-heading">
                Department Roster &amp; Mean Hours
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Headcount and average logged duration per team
              </p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentBreakdown}
                  margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="2 4" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="department"
                    tick={{ fontSize: 10, fill: '#71717a', fontFamily: '"JetBrains Mono"' }}
                    axisLine={{ stroke: axisStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#71717a', fontFamily: '"JetBrains Mono"' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={chartTooltip} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: '"JetBrains Mono"' }} />
                  <Bar dataKey="employees" name="Staff" fill={primaryBarColor} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="avgHours" name="Avg Hrs" fill={secondaryBarColor} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 neo-card p-6 flex flex-col justify-between"
          >
            <div className="mb-3">
              <h3 className="text-sm font-semibold t-heading">
                Daily Avg Hours &amp; 14-Day Compliance
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Mean shift length and status ratio
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={trend}
                    margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="silverArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={primaryBarColor} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={primaryBarColor} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 4" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#71717a', fontFamily: '"JetBrains Mono"' }}
                      axisLine={{ stroke: axisStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#71717a', fontFamily: '"JetBrains Mono"' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={chartTooltip} />
                    <Area
                      type="monotone"
                      dataKey="avgHours"
                      name="Avg Hrs"
                      stroke={primaryBarColor}
                      strokeWidth={2}
                      fill="url(#silverArea)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-5 h-52 flex flex-col items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={38}
                      outerRadius={60}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {statusBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={statusColors[idx % statusColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={chartTooltip} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                  {statusBreakdown.map((item, idx) => (
                    <span key={item.name} className="flex items-center gap-1">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: statusColors[idx % statusColors.length],
                        }}
                      />
                      {item.name}: {item.value}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Interactive Data Tables with Sliding Tab Pill */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="neo-card overflow-hidden"
        >
          <div className="px-6 pt-5 pb-4 border-b t-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="neo-inset p-1 rounded-xl inline-flex items-center gap-1 self-start">
              {[
                { id: 'attendance', label: 'Attendance Logs' },
                { id: 'employees', label: `Employees (${employees.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === tab.id ? '' : 't-muted'
                  }`}
                  style={
                    activeTab === tab.id
                      ? { color: 'var(--tab-active-text)' }
                      : undefined
                  }
                >
                  {activeTab === tab.id && (
                    <motion.span
                      layoutId="hrTabPill"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="absolute inset-0 t-tab-active rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlass
                  size={15}
                  className="text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, ID..."
                  className="neo-input pl-8 pr-3 py-1.5 rounded-lg text-xs w-44"
                />
              </div>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="neo-input px-3 py-1.5 rounded-lg text-xs"
              >
                <option value="All" className="bg-white dark:bg-zinc-950">All Depts</option>
                {departments.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-zinc-950">
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
                className="neo-input px-3 py-1.5 rounded-lg text-xs"
              >
                <option value="All" className="bg-white dark:bg-zinc-950">All Shifts</option>
                <option value="Night" className="bg-white dark:bg-zinc-950">Night Shift</option>
                <option value="Morning" className="bg-white dark:bg-zinc-950">Morning Shift</option>
              </select>

              {activeTab === 'employees' && (
                <select
                  value={checkInFilter}
                  onChange={(e) => setCheckInFilter(e.target.value)}
                  className="neo-input px-3 py-1.5 rounded-lg text-xs"
                >
                  <option value="All" className="bg-white dark:bg-zinc-950">All Check-In</option>
                  <option value="checked_in" className="bg-white dark:bg-zinc-950">Checked In</option>
                  <option value="not_checked_in" className="bg-white dark:bg-zinc-950">Not Checked In</option>
                </select>
              )}

              {activeTab === 'attendance' && (
                <>
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="neo-input px-3 py-1.5 rounded-lg text-xs font-mono"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="neo-input px-3 py-1.5 rounded-lg text-xs"
                  >
                    <option value="All" className="bg-white dark:bg-zinc-950">All Statuses</option>
                    <option value="Present" className="bg-white dark:bg-zinc-950">Present</option>
                    <option value="Late" className="bg-white dark:bg-zinc-950">Late</option>
                    <option value="Half-Day" className="bg-white dark:bg-zinc-950">Half-Day</option>
                    <option value="Absent" className="bg-white dark:bg-zinc-950">Absent</option>
                    <option value="On Leave" className="bg-white dark:bg-zinc-950">On Leave</option>
                  </select>
                </>
              )}
            </div>
          </div>

          {activeTab === 'attendance' && (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 t-table-head z-10">
                  <tr className="border-b t-border text-[11px] font-mono uppercase tracking-wider t-muted">
                    <th className="py-3.5 px-6">Employee</th>
                    <th className="py-3.5 px-6">Date</th>
                    <th className="py-3.5 px-6">In</th>
                    <th className="py-3.5 px-6">Out</th>
                    <th className="py-3.5 px-6">Hours</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6">Deducted</th>
                    <th className="py-3.5 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-sm">
                  {attendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs font-mono text-zinc-600">
                        No records match filters.
                      </td>
                    </tr>
                  ) : (
                    attendanceLogs.map((rec) => (
                      <tr key={rec.id} className="t-row border-b t-border transition-colors">
                        <td className="py-3.5 px-6">
                          <p className="font-medium t-heading text-sm">
                            {rec.employee?.name || 'Unknown'}
                          </p>
                          <p className="text-[11px] font-mono t-muted">
                            {rec.employee?.employeeCode} · {rec.employee?.department}
                          </p>
                        </td>
                        <td className="py-3.5 px-6 font-mono text-xs t-body">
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
                          <StatusBadge status={rec.status} />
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
                        <td className="py-3.5 px-6 text-right">
                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            onClick={() => openEditModal(rec)}
                            className="neo-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                          >
                            <PencilSimple size={13} />
                            Override
                          </motion.button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'employees' && (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 t-table-head z-10">
                  <tr className="border-b t-border text-[11px] font-mono uppercase tracking-wider t-muted">
                    <th className="py-3.5 px-6">ID</th>
                    <th className="py-3.5 px-6">Employee</th>
                    <th className="py-3.5 px-6">Team &amp; Shift</th>
                    <th className="py-3.5 px-6">Today</th>
                    <th className="py-3.5 px-6">Leave Pool</th>
                    <th className="py-3.5 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-sm">
                  {employees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs font-mono text-zinc-600">
                        No employees found.
                      </td>
                    </tr>
                  ) : (
                    employees.map((emp) => (
                      <tr key={emp.id} className="t-row border-b t-border transition-colors">
                        <td className="py-3.5 px-6 font-mono text-xs t-body">
                          {emp.employeeCode}
                        </td>
                        <td className="py-3.5 px-6">
                          <p className="font-medium t-heading text-sm">
                            {emp.name}{' '}
                            {emp.role === 'hr' && (
                              <span className="ml-1.5 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded t-pill-neutral">
                                HR
                              </span>
                            )}
                          </p>
                          <p className="text-xs t-muted">{emp.email}</p>
                        </td>
                        <td className="py-3.5 px-6">
                          <p className="t-body text-xs">{emp.department}</p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono t-muted mt-0.5">
                            {emp.shiftType === 'Night' ? (
                              <Moon size={12} className="t-icon" />
                            ) : (
                              <Sun size={12} className="t-muted" />
                            )}
                            {emp.shiftType} · {emp.shiftStart}–{emp.shiftEnd}
                          </span>
                        </td>
                        <td className="py-3.5 px-6">
                          <StatusBadge status={emp.todayStatus} />
                        </td>
                        <td className="py-3.5 px-6 font-mono text-xs font-semibold t-heading">
                          {emp.leaveBalance}d
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            onClick={() => openLeaveModal(emp)}
                            className="neo-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                          >
                            <SlidersHorizontal size={13} />
                            Adjust
                          </motion.button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </main>

      {/* Override Attendance Modal */}
      <AnimatePresence>
        {editingRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 t-modal-backdrop backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="neo-card w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold t-heading">
                    Override Attendance
                  </h3>
                  <p className="text-xs font-mono text-zinc-500">
                    {editingRecord.employee?.name} · {editingRecord.date}
                  </p>
                </div>
                <button
                  onClick={() => setEditingRecord(null)}
                  className="neo-btn p-1.5 rounded-lg text-zinc-400"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveOverride} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                    Status
                  </label>
                  <select
                    value={overrideForm.status}
                    onChange={(e) =>
                      setOverrideForm((p) => ({ ...p, status: e.target.value }))
                    }
                    className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  >
                    <option value="Present" className="bg-white dark:bg-zinc-950">Present (0d)</option>
                    <option value="Late" className="bg-white dark:bg-zinc-950">Late (0d)</option>
                    <option value="Half-Day" className="bg-white dark:bg-zinc-950">Half-Day (-0.5d)</option>
                    <option value="Absent" className="bg-white dark:bg-zinc-950">Absent (-1.0d)</option>
                    <option value="On Leave" className="bg-white dark:bg-zinc-950">On Leave (-1.0d)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                    Working Hours
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="24"
                    value={overrideForm.workingHours}
                    onChange={(e) =>
                      setOverrideForm((p) => ({
                        ...p,
                        workingHours: e.target.value,
                      }))
                    }
                    className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={3}
                    value={overrideForm.notes}
                    onChange={(e) =>
                      setOverrideForm((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="Reason for override..."
                    className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingRecord(null)}
                    className="neo-btn px-4 py-2 rounded-lg text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="submit"
                    disabled={saving}
                    className="neo-btn-white px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save override'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Adjust Leave Balance Modal */}
      <AnimatePresence>
        {adjustingEmp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 t-modal-backdrop backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="neo-card w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold t-heading">
                    Adjust Leave Balance
                  </h3>
                  <p className="text-xs font-mono t-muted">
                    {adjustingEmp.name} ({adjustingEmp.employeeCode}) ·{' '}
                    <span className="t-heading">{adjustingEmp.leaveBalance}d</span>
                  </p>
                </div>
                <button
                  onClick={() => setAdjustingEmp(null)}
                  className="neo-btn p-1.5 rounded-lg text-zinc-400"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveLeaveAdjust} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                    Delta (+ credit / - deduct)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={leaveForm.days}
                    onChange={(e) =>
                      setLeaveForm((p) => ({ ...p, days: e.target.value }))
                    }
                    className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-zinc-400 mb-1">
                    Reason
                  </label>
                  <input
                    type="text"
                    value={leaveForm.reason}
                    onChange={(e) =>
                      setLeaveForm((p) => ({ ...p, reason: e.target.value }))
                    }
                    placeholder="e.g., Compensatory off"
                    className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                    required
                    minLength={2}
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdjustingEmp(null)}
                    className="neo-btn px-4 py-2 rounded-lg text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="submit"
                    disabled={saving}
                    className="neo-btn-white px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                  >
                    {saving ? 'Applying...' : 'Apply'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
