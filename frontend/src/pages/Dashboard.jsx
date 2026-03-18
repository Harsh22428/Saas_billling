import { useApi } from '../hooks/useApi';
import UsageGauge from '../components/UsageGauge';
import UsageChart from '../components/UsageChart';
import StatusBadge from '../components/StatusBadge';

export default function Dashboard() {
  const { data: tenantData, loading: tenantLoading } = useApi('/tenants/me');
  const { data: usageData, loading: usageLoading } = useApi('/billing/usage');

  if (tenantLoading || usageLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const plan = tenantData?.plan;
  const usage = usageData?.usage;
  const period = usageData?.period;
  const dailyApiCalls = usageData?.dailyApiCalls || [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Billing Dashboard</h1>
        <p className="text-surface-200/50 text-sm mt-1">
          Overview of your subscription, usage, and billing status
        </p>
      </div>

      {/* Plan Overview Card */}
      <div className="glass-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-surface-200/50 uppercase tracking-wider">
              Current Plan
            </span>
            <h2 className="text-xl font-bold text-white mt-1">
              {plan?.name || 'No Plan'}
            </h2>
            <p className="text-surface-200/40 text-sm">
              ${plan?.price || 0}/{plan?.interval || 'month'}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-surface-200/50 uppercase tracking-wider">
              Next Renewal
            </span>
            <p className="text-white font-semibold mt-1">
              {period?.end ? new Date(period.end).toLocaleDateString('en-US', {
                year: 'numeric', month: 'short', day: 'numeric'
              }) : 'N/A'}
            </p>
            <StatusBadge status="active" />
          </div>
        </div>
      </div>

      {/* Usage Gauges Grid */}
      <div>
        <h3 className="text-sm font-semibold text-white mb-4">Usage This Period</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <UsageGauge
            label="API Calls"
            used={usage?.api_calls?.used || 0}
            limit={usage?.api_calls?.limit || 0}
          />
          <UsageGauge
            label="Storage (GB)"
            used={usage?.storage_gb?.used || 0}
            limit={usage?.storage_gb?.limit || 0}
          />
          <UsageGauge
            label="Seats"
            used={usage?.seats?.used || 0}
            limit={usage?.seats?.limit || 0}
          />
        </div>
      </div>

      {/* Usage Chart */}
      <UsageChart data={dailyApiCalls} />
    </div>
  );
}
