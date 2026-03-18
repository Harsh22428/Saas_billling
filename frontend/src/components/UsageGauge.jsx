/**
 * Usage Gauge — circular-style progress indicator.
 */
export default function UsageGauge({ label, used, limit, color = 'primary' }) {
  const pct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
  const isWarning = pct >= 80;
  const isDanger = pct >= 95;

  const barColor = isDanger
    ? 'bg-red-500'
    : isWarning
    ? 'bg-amber-500'
    : `bg-${color}-500`;

  const glowColor = isDanger
    ? 'shadow-red-500/20'
    : isWarning
    ? 'shadow-amber-500/20'
    : `shadow-${color}-500/20`;

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-surface-200/60 uppercase tracking-wider">
          {label}
        </span>
        <span className="text-xs text-surface-200/40">
          {used.toLocaleString()} / {limit.toLocaleString()}
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full h-2 bg-surface-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${
            isDanger ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-primary-500'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Percentage */}
      <div className="mt-2 text-right">
        <span
          className={`text-lg font-bold ${
            isDanger ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-primary-400'
          }`}
        >
          {pct.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}
