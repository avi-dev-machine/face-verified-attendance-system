const STATUS_STYLES = {
  Present: {
    pill: 't-alert-green',
    dot: 'bg-emerald-500',
  },
  Late: {
    pill: 't-pill-neutral',
    dot: 'bg-zinc-500',
  },
  'Half-Day': {
    pill: 't-pill-neutral',
    dot: 'bg-zinc-400',
  },
  Absent: {
    pill: 't-alert-red',
    dot: 'bg-rose-500',
  },
  'On Leave': {
    pill: 't-pill-neutral',
    dot: 'bg-zinc-500',
  },
  'Not Checked In': {
    pill: 'neo-inset t-muted',
    dot: 'bg-zinc-400',
  },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES['Not Checked In'];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium ${cfg.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {status}
    </span>
  );
}
