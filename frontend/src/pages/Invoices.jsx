import { useApi } from '../hooks/useApi';
import StatusBadge from '../components/StatusBadge';

export default function Invoices() {
  const { data, loading, error } = useApi('/billing/invoices');

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const invoices = data?.invoices || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Invoices</h1>
        <p className="text-surface-200/50 text-sm mt-1">Billing history for your organisation</p>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-surface-700/50">
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Invoice</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Amount</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Status</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Period</th>
              <th className="text-right px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800/50">
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-surface-200/40 text-sm">
                  No invoices yet. Subscribe to a plan to get started.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr
                  key={inv._id}
                  className="hover:bg-surface-800/30 transition-colors"
                >
                  <td className="px-6 py-4">
                    <span className="text-sm font-medium text-white">
                      {inv.stripeInvoiceId?.slice(0, 16) || 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-white">
                      ${inv.amount?.toFixed(2)}
                    </span>
                    <span className="text-xs text-surface-200/40 ml-1 uppercase">{inv.currency}</span>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="px-6 py-4 text-sm text-surface-200/60">
                    {new Date(inv.periodStart).toLocaleDateString()} —{' '}
                    {new Date(inv.periodEnd).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {inv.pdfUrl ? (
                      <a
                        href={inv.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary-400 hover:text-primary-300 font-medium transition-colors"
                      >
                        📄 Download
                      </a>
                    ) : (
                      <span className="text-xs text-surface-200/30">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {data?.pagination && data.pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-surface-700/50 flex items-center justify-between">
            <span className="text-xs text-surface-200/40">
              Page {data.pagination.page} of {data.pagination.pages} · {data.pagination.total} invoices total
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
