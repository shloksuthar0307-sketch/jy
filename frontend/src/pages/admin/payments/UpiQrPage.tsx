import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { GatewayAccountConfigItem } from '../../../types/paymentAdmin';
import {
  QrCode,
  CheckCircle2,
  XCircle,
  Plus,
  RefreshCw,
  Power,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Copy,
  Info,
  Layers,
  Activity,
  X
} from 'lucide-react';

export const UpiQrPage: React.FC = () => {
  const [accounts, setAccounts] = useState<GatewayAccountConfigItem[]>([]);
  const [gatewayUrls, setGatewayUrls] = useState<{ gateway_base_url: string; checkout_portal_url: string }>({
    gateway_base_url: '',
    checkout_portal_url: '',
  });
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; status: string; message: string } | null>(null);

  // New Account Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [vpaId, setVpaId] = useState('');
  const [accName, setAccName] = useState('');
  const [bankName, setBankName] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adding, setAdding] = useState(false);

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getUpiAccounts();
      setAccounts(res.data.accounts);
      setGatewayUrls({
        gateway_base_url: res.data.gateway_base_url,
        checkout_portal_url: res.data.checkout_portal_url,
      });
    } catch (err) {
      console.error('Failed to load UPI accounts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleToggle = async (id: string, currentActive: boolean) => {
    try {
      await paymentAdminApi.toggleUpiAccount(id, { is_active: !currentActive });
      fetchAccounts();
    } catch {
      alert('Failed to update account state.');
    }
  };

  const handleSetPrimary = async (id: string) => {
    try {
      await paymentAdminApi.toggleUpiAccount(id, { is_primary: true });
      fetchAccounts();
    } catch {
      alert('Failed to set primary account.');
    }
  };

  const handleTestConnectivity = async (id?: string) => {
    setTestingId(id || 'global');
    try {
      const res = await paymentAdminApi.testUpiConnectivity(id);
      setTestResult({
        id: id || 'global',
        status: res.data.status,
        message: res.data.message || 'Receiver socket responded.',
      });
      fetchAccounts();
    } catch (err: any) {
      setTestResult({
        id: id || 'global',
        status: 'DOWN',
        message: 'Could not connect to gateway receiver.',
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vpaId || !accName) return;

    setAdding(true);
    try {
      await paymentAdminApi.createUpiAccount({
        account_identifier: vpaId.trim(),
        account_name: accName.trim(),
        bank_name: bankName.trim(),
        is_primary: isPrimary,
        ...(confirmPassword ? { confirm_password: confirmPassword } : {}),
      });
      setShowAddModal(false);
      setVpaId('');
      setAccName('');
      setBankName('');
      setIsPrimary(false);
      setConfirmPassword('');
      fetchAccounts();
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Failed to create UPI account.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">UPI QR & Receiver Management</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure sovereign UPI payment accounts, dynamic QR stand strings, and probe observer connectivity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleTestConnectivity()}
            disabled={testingId === 'global'}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 disabled:opacity-50"
          >
            <Activity size={14} className={testingId === 'global' ? 'animate-spin' : 'text-emerald-400'} />
            <span>Test Gateway Link</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
          >
            <Plus size={14} />
            <span>Add UPI Account</span>
          </button>
        </div>
      </div>

      {testResult && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            testResult.status === 'HEALTHY'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-yellow-500/15 border-yellow-500/30 text-yellow-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{testResult.message} (Receiver Status: {testResult.status})</span>
          </div>
          <button onClick={() => setTestResult(null)} className="hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Configured UPI Accounts Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-500 text-xs">
            Loading configured accounts...
          </div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc.id}
              className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                acc.is_primary
                  ? 'bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 border-emerald-500/40 shadow-lg shadow-emerald-500/5'
                  : 'bg-slate-900/80 border-slate-800'
              }`}
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                      <QrCode size={20} />
                    </div>
                    <div>
                      <div className="font-bold text-white text-sm">{acc.account_name}</div>
                      <div className="text-[11px] font-mono text-emerald-400">{acc.account_identifier}</div>
                    </div>
                  </div>

                  {acc.is_primary && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                      PRIMARY
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Bank Name:</span>
                    <span className="font-medium text-slate-200">{acc.bank_name || 'HDFC / ICICI'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Mode:</span>
                    <span className="font-mono text-slate-300">{acc.provider_type}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Receiver Status:</span>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        acc.connectivity_status === 'REACHABLE' || acc.connectivity_status === 'CONFIGURED'
                          ? 'text-emerald-400'
                          : 'text-yellow-400'
                      }`}
                    >
                      {acc.connectivity_status}
                    </span>
                  </div>
                </div>

                {/* Dynamic QR Preview Link */}
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800/80 text-[10px] font-mono text-slate-400 truncate">
                  <span className="text-slate-500">QR Payload: </span>
                  {acc.qr_data_string}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                <button
                  onClick={() => handleToggle(acc.id, acc.is_active)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    acc.is_active
                      ? 'bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  }`}
                >
                  <Power size={13} />
                  <span>{acc.is_active ? 'Disable' : 'Enable'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    disabled={testingId === acc.id}
                    onClick={() => handleTestConnectivity(acc.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                    title="Test Connectivity"
                  >
                    <RefreshCw size={13} className={testingId === acc.id ? 'animate-spin' : ''} />
                  </button>

                  {!acc.is_primary && (
                    <button
                      onClick={() => handleSetPrimary(acc.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium"
                    >
                      Make Primary
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Gateway Capabilities & Unsupported Operations Specification */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3 text-xs">
        <h3 className="font-semibold text-slate-200 flex items-center gap-2">
          <Info size={15} className="text-emerald-400" />
          <span>Official YouPI Gateway Specification & Unsupported Operations Documentation</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-300">
          <div className="space-y-1">
            <div className="font-semibold text-emerald-400">Supported Gateway Capabilities:</div>
            <ul className="list-disc list-inside space-y-0.5 text-slate-400 text-[11px]">
              <li>Autonomous dynamic QR stand generation with authoritative Decimal pricing.</li>
              <li>Dual observer verification via SMS parser and network telemetry.</li>
              <li>Cryptographic HMAC-SHA256 signature verification (V1 & V2 with timestamp replay defense).</li>
              <li>Session timeout auto-expiration and slot release.</li>
            </ul>
          </div>

          <div className="space-y-1">
            <div className="font-semibold text-yellow-400">Documented Unsupported Operations:</div>
            <ul className="list-disc list-inside space-y-0.5 text-slate-400 text-[11px]">
              <li>Automated bank refund APIs are NOT supported by YouPI-PG sovereign architecture.</li>
              <li>Private banking API keys are not exposed over the REST interface.</li>
              <li>Credit card tokenization / recurring auto-debit is unsupported.</li>
              <li>Direct NPCI switch routing is unsupported (operates as observer gateway).</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Add New UPI Account Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <QrCode size={18} className="text-emerald-400" />
                <span>Configure New UPI Account</span>
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Virtual Payment Address (VPA / UPI ID) <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. jyotieng@okaxis or business@icici"
                  value={vpaId}
                  onChange={(e) => setVpaId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Account Display Name <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Jyoti Engineering Works Primary"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. ICICI Bank Corporate"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="primaryCheck"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded bg-slate-950 border-slate-800 text-emerald-500 focus:ring-emerald-500"
                />
                <label htmlFor="primaryCheck" className="text-slate-300 cursor-pointer select-none">
                  Set as Primary Checkout UPI Account
                </label>
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">Confirm Admin Password</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password to add UPI account"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50"
                >
                  {adding ? 'Saving...' : 'Save UPI Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
