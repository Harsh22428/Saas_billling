export default function StatusBadge({ status }) {
  const styles = {
    paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    open: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    past_due: 'bg-red-500/10 text-red-400 border-red-500/20',
    canceled: 'bg-surface-200/10 text-surface-200/50 border-surface-200/20',
    draft: 'bg-surface-200/10 text-surface-200/50 border-surface-200/20',
    void: 'bg-surface-200/10 text-surface-200/30 border-surface-200/10',
    trialing: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    incomplete: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || styles.draft
      }`}
    >
      {status?.replace('_', ' ')}
    </span>
  );
}
