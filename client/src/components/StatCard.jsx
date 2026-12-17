import { motion } from 'framer-motion';

export default function StatCard({
  icon: Icon,
  label,
  value,
  subtext,
  delay = 0,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.18 } }}
      className="neo-card p-5 flex items-start justify-between gap-3"
    >
      <div>
        <p className="text-[11px] font-mono uppercase tracking-wider t-muted">
          {label}
        </p>
        <p className="mt-2.5 text-2xl sm:text-3xl font-semibold t-heading tracking-tight font-mono tabular-nums">
          {value}
        </p>
        {subtext && (
          <p className="mt-1.5 text-xs t-muted">{subtext}</p>
        )}
      </div>
      {Icon && (
        <div className="neo-inset p-2.5 rounded-xl t-icon">
          <Icon size={20} weight="light" />
        </div>
      )}
    </motion.div>
  );
}
