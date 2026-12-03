import React, { useState, useEffect } from 'react';
import {
  Users,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Edit,
  X,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { AdminUserItem } from '../../../types/paymentAdmin';
import {
  TextureCard,
  LuxuryButton,
  LuxuryInput,
  LuxuryTextarea,
  LuxurySelect,
} from '../../../components/cult';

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
    const map: Record<string, { label: string; icon: React.ReactNode; style: string }> = {
      SUPER_ADMIN: {
        label: 'Super Admin',
        icon: <ShieldAlert className="w-3.5 h-3.5" />,
        style: 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/50',
      },
      PAYMENT_ADMIN: {
        label: 'Payment Admin',
        icon: <ShieldCheck className="w-3.5 h-3.5" />,
        style: 'bg-[#11100E] text-[#F8F4EE] border-[#6F4E37]',
      },
      FINANCE_ADMIN: {
        label: 'Finance Admin',
        icon: <Shield className="w-3.5 h-3.5" />,
        style: 'bg-[#11100E] text-[#DCC7A1] border-[#3B3027]',
      },
      SUPPORT_ADMIN: {
        label: 'Support Admin',
        icon: <UserCheck className="w-3.5 h-3.5" />,
        style: 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]',
      },
      VIEWER: {
        label: 'Viewer',
        icon: <Users className="w-3.5 h-3.5" />,
        style: 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]',
      },
    };
    const cfg = map[role] || map.VIEWER;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium border ${cfg.style}`}>
        {cfg.icon}
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-sm bg-[#1C1916] text-[#DCC7A1] border border-[#3B3027]">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
            Admin Users &amp; Role Permissions (RBAC)
          </h1>
          <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
            Manage administrative personnel access levels, payment approval rights, and ledger audit privileges.
          </p>
        </div>
      </div>

      {actionSuccess && (
        <div className="p-4 rounded-sm bg-[#1C1916] border border-[#DCC7A1]/50 text-[#DCC7A1] flex items-center gap-3 text-xs">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Role Matrix Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            role: 'SUPER_ADMIN',
            icon: ShieldAlert,
            desc: 'Full root privileges. Can manage admin accounts, alter gateway API keys, and perform sensitive overrides.',
          },
          {
            role: 'PAYMENT_ADMIN',
            icon: ShieldCheck,
            desc: 'Manage transactions, inspect webhook delivery failures, trigger safe retries, and execute manual reconciliation.',
          },
          {
            role: 'FINANCE_ADMIN',
            icon: Shield,
            desc: 'Review settlement reports, manage manual refund requests, and audit bank reference mismatches.',
          },
          {
            role: 'SUPPORT_ADMIN',
            icon: UserCheck,
            desc: 'Look up customer payment history and diagnose order status problems. Restricted from altering ledger state.',
          },
          {
            role: 'VIEWER',
            icon: Users,
            desc: 'Read-only visibility across analytics dashboards and financial reports. Zero write permissions.',
          },
        ].map((item) => {
          const IconComp = item.icon;
          return (
            <TextureCard key={item.role} className="p-4">
              <div className="flex items-center gap-2 text-[#DCC7A1] font-medium text-xs font-mono">
                <IconComp className="w-4 h-4" />
                <span>{item.role}</span>
              </div>
              <p className="text-[11px] text-[#B9AD9D] mt-2 leading-relaxed font-light">{item.desc}</p>
            </TextureCard>
          );
        })}
      </div>

      {/* Admin Users Table */}
      <TextureCard className="overflow-hidden">
        <div className="p-5 border-b border-[#3B3027] flex items-center justify-between">
          <h3 className="font-serif text-lg text-[#F8F4EE]">Authorized Administrative Accounts</h3>
          <span className="text-xs text-[#B9AD9D]">{users.length} staff users</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-[#B9AD9D] text-xs">Loading administrators...</div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-[#B9AD9D] text-xs">No admin users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#11100E] text-[#DCC7A1] border-b border-[#3B3027] text-[10px] uppercase tracking-[0.15em]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">User Details</th>
                  <th className="py-3.5 px-4 font-medium">Current Role</th>
                  <th className="py-3.5 px-4 font-medium">Staff Status</th>
                  <th className="py-3.5 px-4 font-medium">Active</th>
                  <th className="py-3.5 px-4 font-medium">Registered</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B3027]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#F8F4EE]">
                        {u.first_name || u.last_name
                          ? `${u.first_name} ${u.last_name}`
                          : 'Administrative User'}
                      </div>
                      <div className="text-xs text-[#B9AD9D] font-mono">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-sm text-[11px] font-mono bg-[#11100E] border border-[#3B3027] text-[#F8F4EE]">
                        {u.is_staff ? 'Staff Flagged' : 'Regular'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[11px] font-medium ${
                          u.is_active ? 'text-[#DCC7A1]' : 'text-[#E7D5B5]'
                        }`}
                      >
                        {u.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#B9AD9D] text-xs">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenEdit(u)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium bg-[#11100E] hover:border-[#DCC7A1] text-[#F8F4EE] border border-[#3B3027] transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5 text-[#DCC7A1]" />
                        Modify Role
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </TextureCard>

      {/* Role Modification Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#11100E]/85 backdrop-blur-sm">
          <TextureCard className="max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#3B3027]">
              <div className="flex items-center gap-2 text-[#F8F4EE] font-serif text-lg">
                <Shield className="w-5 h-5 text-[#DCC7A1]" />
                <h3>Modify Role &amp; Privileges</h3>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="p-1 rounded-sm text-[#B9AD9D] hover:text-[#F8F4EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3.5 rounded-sm bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#DCC7A1] flex-shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateRole} className="space-y-4 text-xs">
              <div>
                <label className="text-[11px] uppercase tracking-[0.16em] text-[#B9AD9D] block mb-1.5">
                  Target Administrator
                </label>
                <div className="p-3 bg-[#11100E] border border-[#3B3027] rounded-sm text-[#F8F4EE] font-mono">
                  {selectedUser.email}
                </div>
              </div>

              <LuxurySelect
                label="Assigned Role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
              >
                <option value="SUPER_ADMIN">SUPER_ADMIN (Root System Access)</option>
                <option value="PAYMENT_ADMIN">PAYMENT_ADMIN (Reconciliation &amp; Webhooks)</option>
                <option value="FINANCE_ADMIN">FINANCE_ADMIN (Settlement &amp; Refunds)</option>
                <option value="SUPPORT_ADMIN">SUPPORT_ADMIN (Customer Lookup Only)</option>
                <option value="VIEWER">VIEWER (Read-Only)</option>
              </LuxurySelect>

              <LuxuryTextarea
                label="Reason for Role Change *"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Mandatory administrative justification for audit ledger..."
                rows={3}
                required
              />

              <LuxuryInput
                label="Confirm Admin Password"
                type="password"
                autoComplete="current-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Enter your password to confirm privilege change"
              />

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#3B3027]">
                <LuxuryButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => setSelectedUser(null)}
                >
                  Cancel
                </LuxuryButton>
                <LuxuryButton type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Applying...' : 'Save Privileges'}
                </LuxuryButton>
              </div>
            </form>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
