import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function Plans() {
  const { data: plans, loading } = useApi('/plans');
  const { data: tenantData } = useApi('/tenants/me');
  const [upgrading, setUpgrading] = useState(false);
  const [modal, setModal] = useState(null); // { plan, action }
  const [message, setMessage] = useState('');

  const currentPlanId = tenantData?.plan?._id;

  const handleAction = async (plan, action) => {
    setModal({ plan, action });
  };

  const confirmAction = async () => {
    if (!modal) return;
    setUpgrading(true);
    setMessage('');
    let isRedirecting = false;

    try {
      let response;
      if (modal.action === 'subscribe') {
        response = await api.post('/billing/subscribe', { planId: modal.plan._id });
        const checkoutUrl = response.data?.data?.checkoutUrl || response.data?.checkoutUrl;
        
        if (checkoutUrl) {
          isRedirecting = true;
          setMessage('Redirecting to Stripe Checkout...');
          window.location.href = checkoutUrl;
          return;
        }
        setMessage(`Subscribed to ${modal.plan.name}!`);
      } else if (modal.action === 'change') {
        response = await api.post('/billing/change-plan', { planId: modal.plan._id });
        const checkoutUrl = response.data?.data?.checkoutUrl || response.data?.checkoutUrl;
        
        if (checkoutUrl) {
          isRedirecting = true;
          setMessage('Redirecting to Stripe Checkout...');
          window.location.href = checkoutUrl;
          return;
        }
        setMessage(`Switched to ${modal.plan.name}!`);
      } else if (modal.action === 'cancel') {
        await api.post('/billing/cancel');
        setMessage('Subscription will cancel at period end.');
      }
    } catch (err) {
      setMessage(err.response?.data?.error || 'Action failed.');
    } finally {
      if (!isRedirecting) {
        setUpgrading(false);
        setModal(null);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Subscription Plans</h1>
        <p className="text-surface-200/50 text-sm mt-1">Choose the right plan for your team</p>
      </div>

      {message && (
        <div className="bg-primary-500/10 border border-primary-500/20 text-primary-300 px-4 py-3 rounded-lg text-sm animate-fade-in">
          {message}
        </div>
      )}

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {(plans || []).map((plan) => {
          const isCurrent = plan._id === currentPlanId;

          return (
            <div
              key={plan._id}
              className={`glass-card p-6 flex flex-col relative transition-all duration-300 ${
                isCurrent ? 'ring-2 ring-primary-500/50' : 'hover:scale-[1.02]'
              }`}
            >
              {isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary-600 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                  Current
                </div>
              )}

              <h3 className="text-lg font-bold text-white">{plan.name}</h3>
              <div className="mt-3 mb-5">
                <span className="text-3xl font-extrabold text-white">${plan.price}</span>
                <span className="text-surface-200/40 text-sm">/{plan.interval}</span>
              </div>

              {/* Limits */}
              <ul className="space-y-2.5 flex-1 mb-6">
                <li className="flex items-center gap-2 text-sm text-surface-200/70">
                  <span className="text-emerald-400">✓</span>
                  {plan.limits.seats} seats
                </li>
                <li className="flex items-center gap-2 text-sm text-surface-200/70">
                  <span className="text-emerald-400">✓</span>
                  {plan.limits.storageGB} GB storage
                </li>
                <li className="flex items-center gap-2 text-sm text-surface-200/70">
                  <span className="text-emerald-400">✓</span>
                  {plan.limits.apiCallsPerMonth.toLocaleString()} API calls/mo
                </li>
              </ul>

              {/* Action Button */}
              {isCurrent ? (
                <button
                  onClick={() => handleAction(plan, 'cancel')}
                  className="w-full py-2.5 border border-red-500/30 text-red-400 text-sm font-medium rounded-lg hover:bg-red-500/10 transition-all"
                >
                  Cancel Plan
                </button>
              ) : currentPlanId ? (
                <button
                  onClick={() => handleAction(plan, 'change')}
                  className="w-full py-2.5 bg-gradient-to-r from-primary-600 to-primary-500 text-white text-sm font-semibold rounded-lg hover:from-primary-500 hover:to-primary-400 transition-all shadow-lg shadow-primary-500/20"
                >
                  Switch to {plan.name}
                </button>
              ) : (
                <button
                  onClick={() => handleAction(plan, 'subscribe')}
                  className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-cyan-600 text-white text-sm font-semibold rounded-lg hover:from-emerald-500 hover:to-cyan-500 transition-all shadow-lg shadow-emerald-500/20"
                >
                  Subscribe
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Confirmation Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
          <div className="glass-card p-8 max-w-md w-full mx-4 animate-slide-up">
            <h3 className="text-lg font-bold text-white mb-2">
              {modal.action === 'cancel'
                ? 'Cancel Subscription'
                : modal.action === 'subscribe'
                ? `Subscribe to ${modal.plan.name}`
                : `Switch to ${modal.plan.name}`}
            </h3>
            <p className="text-surface-200/60 text-sm mb-6">
              {modal.action === 'cancel'
                ? 'Your subscription will remain active until the end of the current billing period.'
                : `You'll be charged $${modal.plan.price}/${modal.plan.interval}. Proration will be applied.`}
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => !upgrading && setModal(null)}
                disabled={upgrading}
                className={`flex-1 py-2.5 border border-surface-700 text-surface-200/70 text-sm font-medium rounded-lg transition-all ${
                  upgrading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-surface-800/50'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={confirmAction}
                disabled={upgrading}
                className={`flex-1 py-2.5 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-all disabled:opacity-75 disabled:cursor-wait ${
                  modal.action === 'cancel'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-gradient-to-r from-primary-600 to-primary-500 hover:from-primary-500 hover:to-primary-400'
                }`}
              >
                {upgrading && (
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                )}
                {upgrading 
                  ? (message.includes('Redirecting') ? 'Redirecting...' : 'Processing…') 
                  : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
