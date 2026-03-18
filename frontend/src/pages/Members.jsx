import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import api from '../services/api';

export default function Members() {
  const { data: users, loading, refetch } = useApi('/users');
  const { data: tenantData } = useApi('/tenants/me');
  const { user: currentUser } = useAuth();

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [invitePassword, setInvitePassword] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const seatLimit = tenantData?.plan?.limits?.seats || 0;
  const currentSeats = users?.length || 0;

  const handleInvite = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    try {
      await api.post('/users/invite', {
        email: inviteEmail,
        role: inviteRole,
        password: invitePassword,
      });
      setMessage(`Invited ${inviteEmail} as ${inviteRole}.`);
      setInviteEmail('');
      setInvitePassword('');
      setShowInvite(false);
      refetch();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Invite failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (userId) => {
    if (!window.confirm('Remove this member?')) return;
    try {
      await api.delete(`/users/${userId}`);
      refetch();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Remove failed.');
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await api.patch(`/users/${userId}/role`, { role: newRole });
      refetch();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Role change failed.');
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Team Members</h1>
          <p className="text-surface-200/50 text-sm mt-1">
            {currentSeats} / {seatLimit} seats used
          </p>
        </div>
        <button
          onClick={() => setShowInvite(!showInvite)}
          disabled={currentSeats >= seatLimit && seatLimit > 0}
          className="px-5 py-2.5 bg-gradient-to-r from-primary-600 to-primary-500 text-white text-sm font-semibold rounded-lg hover:from-primary-500 hover:to-primary-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-primary-500/20"
        >
          {currentSeats >= seatLimit && seatLimit > 0 ? 'Seat Limit Reached' : '+ Invite Member'}
        </button>
      </div>

      {/* Seat limit progress */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-surface-200/50">Seat Usage</span>
          <span className="text-surface-200/40">
            {currentSeats} / {seatLimit}
          </span>
        </div>
        <div className="w-full h-2 bg-surface-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              currentSeats >= seatLimit ? 'bg-red-500' : 'bg-primary-500'
            }`}
            style={{ width: `${seatLimit > 0 ? (currentSeats / seatLimit) * 100 : 0}%` }}
          />
        </div>
      </div>

      {message && (
        <div className="bg-primary-500/10 border border-primary-500/20 text-primary-300 px-4 py-3 rounded-lg text-sm animate-fade-in">
          {message}
        </div>
      )}

      {/* Invite Form */}
      {showInvite && (
        <form onSubmit={handleInvite} className="glass-card p-6 animate-slide-up space-y-4">
          <h3 className="text-sm font-semibold text-white">Invite a New Member</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
              placeholder="Email address"
              className="px-4 py-2.5 bg-surface-900 border border-surface-700 rounded-lg text-white text-sm placeholder-surface-200/30 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            />
            <input
              type="password"
              value={invitePassword}
              onChange={(e) => setInvitePassword(e.target.value)}
              required
              placeholder="Temporary password"
              className="px-4 py-2.5 bg-surface-900 border border-surface-700 rounded-lg text-white text-sm placeholder-surface-200/30 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="px-4 py-2.5 bg-surface-900 border border-surface-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="px-4 py-2 border border-surface-700 text-surface-200/70 text-sm rounded-lg hover:bg-surface-800/50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-500 disabled:opacity-50"
            >
              {submitting ? 'Sending…' : 'Send Invite'}
            </button>
          </div>
        </form>
      )}

      {/* Members Table */}
      <div className="glass-card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-surface-700/50">
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Member</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Role</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Joined</th>
              <th className="text-right px-6 py-4 text-xs font-semibold text-surface-200/50 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800/50">
            {(users || []).map((member) => (
              <tr key={member._id} className="hover:bg-surface-800/30 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-bold">
                      {member.email?.charAt(0)?.toUpperCase()}
                    </div>
                    <span className="text-sm font-medium text-white">{member.email}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  {member.role === 'owner' ? (
                    <StatusBadge status="active" />
                  ) : (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member._id, e.target.value)}
                      disabled={member._id === currentUser?.id}
                      className="bg-surface-900 border border-surface-700 text-surface-200/70 text-xs rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500/50 disabled:opacity-50"
                    >
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  )}
                </td>
                <td className="px-6 py-4 text-sm text-surface-200/50">
                  {new Date(member.createdAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 text-right">
                  {member.role !== 'owner' && member._id !== currentUser?.id && (
                    <button
                      onClick={() => handleRemove(member._id)}
                      className="text-xs text-red-400 hover:text-red-300 font-medium transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
