import React, { useState, useEffect } from 'react';
import {
  Users,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Clock,
  Edit,
  X,
  AlertCircle,
  CheckCircle,
  FileText
} from 'lucide-react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { AdminUserItem } from '../../../types/paymentAdmin';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [newRole, setNewRole] = useState<string>('PAYMENT_ADMIN');
  const [reason, setReason] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getAdminUsers();
      setUsers(res.data.results || []);
    } catch (err: any) {
      console.error('Failed to load admin users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenEdit = (user: AdminUserItem) => {
    setSelectedUser(user);
    setNewRole(user.role);
    setReason('');
    setConfirmPassword('');
    setActionError(null);
    setActionSuccess(null);
  };

  const handleUpdateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (!reason.trim()) {
      setActionError('An explicit audit justification reason is required for role modification.');
      return;
    }

    setSubmitting(true);
    setActionError(null);
    try {
      await paymentAdminApi.updateAdminRole(
        selectedUser.id,
        newRole,
        reason,
        confirmPassword || undefined
      );
      setActionSuccess(`Successfully updated role for ${selectedUser.email} to ${newRole}`);
      setSelectedUser(null);
      setConfirmPassword('');
      fetchUsers();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to update user role.');
    } finally {
      setSubmitting(false);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <ShieldAlert className="w-3.5 h-3.5" />
            Super Admin
          </span>
        );
      case 'PAYMENT_ADMIN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            Payment Admin
          </span>
        );
      case 'FINANCE_ADMIN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Shield className="w-3.5 h-3.5" />
            Finance Admin
          </span>
        );
      case 'SUPPORT_ADMIN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <UserCheck className="w-3.5 h-3.5" />
            Support Admin
          </span>
        );
      case 'VIEWER':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <Users className="w-3.5 h-3.5" />
            Viewer
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Admin Users & Role Permissions (RBAC)
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Manage administrative personnel access levels, payment approval rights, and ledger audit privileges.
              </p>
            </div>
          </div>
        </div>
      </div>

      {actionSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-3 text-sm">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Role Matrix Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-purple-900/40">
          <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs">
            <ShieldAlert className="w-4 h-4" />
            <span>SUPER_ADMIN</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
            Full root privileges. Can manage admin accounts, alter gateway API keys, and perform sensitive system overrides.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-blue-900/40">
          <div className="flex items-center gap-2 text-blue-400 font-semibold text-xs">
            <ShieldCheck className="w-4 h-4" />
            <span>PAYMENT_ADMIN</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
            Manage transactions, inspect webhook delivery failures, trigger safe retries, and execute manual reconciliation.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-emerald-900/40">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
            <Shield className="w-4 h-4" />
            <span>FINANCE_ADMIN</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
            Review settlement reports, manage manual refund requests, and audit bank reference mismatches.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-amber-900/40">
          <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs">
            <UserCheck className="w-4 h-4" />
            <span>SUPPORT_ADMIN</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
            Look up customer payment history and diagnose order status problems. Restricted from altering ledger state.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <div className="flex items-center gap-2 text-slate-400 font-semibold text-xs">
            <Users className="w-4 h-4" />
            <span>VIEWER</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
            Read-only visibility across analytics dashboards and financial reports. Zero write permissions.
          </p>
        </div>
      </div>

      {/* Admin Users Table */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-sm">
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Authorized Administrative Accounts</h3>
          <span className="text-xs text-slate-400">{users.length} staff users</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">Loading administrators...</div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-slate-400">No admin users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800/80 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">User Details</th>
                  <th className="py-3.5 px-4 font-semibold">Current Role</th>
                  <th className="py-3.5 px-4 font-semibold">Staff Status</th>
                  <th className="py-3.5 px-4 font-semibold">Active</th>
                  <th className="py-3.5 px-4 font-semibold">Registered</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-white">{u.first_name || u.last_name ? `${u.first_name} ${u.last_name}` : 'Administrative User'}</div>
                      <div className="text-xs text-slate-400 font-mono">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {getRoleBadge(u.role)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${u.is_staff ? 'bg-blue-500/10 text-blue-400' : 'bg-slate-800 text-slate-400'}`}>
                        {u.is_staff ? 'Staff Flagged' : 'Regular'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${u.is_active ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {u.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-xs">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenEdit(u)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        Modify Role
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Role Modification Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Shield className="w-5 h-5 text-purple-400" />
                <h3>Modify Role & Privileges</h3>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateRole} className="space-y-4 text-sm">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Target Administrator</label>
                <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-200 text-xs font-mono">
                  {selectedUser.email}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Assigned Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="SUPER_ADMIN">SUPER_ADMIN (Root System Access)</option>
                  <option value="PAYMENT_ADMIN">PAYMENT_ADMIN (Reconciliation & Webhooks)</option>
                  <option value="FINANCE_ADMIN">FINANCE_ADMIN (Settlement & Refunds)</option>
                  <option value="SUPPORT_ADMIN">SUPPORT_ADMIN (Customer Lookup Only)</option>
                  <option value="VIEWER">VIEWER (Read-Only)</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  Reason for Role Change <span className="text-rose-400">*</span>
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Mandatory administrative justification for audit ledger..."
                  rows={3}
                  required
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Confirm Admin Password</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Enter your password to confirm privilege change"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-50 transition-all shadow-lg shadow-purple-500/20"
                >
                  {submitting ? 'Applying...' : 'Save Privileges'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
