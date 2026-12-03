import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { GatewayAccountConfigItem } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton, LuxuryInput } from '../../../components/cult';
import { QrCode, CheckCircle2, Plus, RefreshCw, Power, Info, Activity, X } from 'lucide-react';

export const UpiQrPage: React.FC = () => {
  const [accounts, setAccounts] = useState<GatewayAccountConfigItem[]>([]);
  const [, setGatewayUrls] = useState<{ gateway_base_url: string; checkout_portal_url: string }>({
    gateway_base_url: '',
    checkout_portal_url: '',
  });
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; status: string; message: string } | null>(
    null
  );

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
    } catch {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
            UPI QR &amp; Receiver Management
          </h1>
          <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
            Configure sovereign UPI payment accounts, dynamic QR stand strings, and probe observer connectivity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <LuxuryButton
            variant="subtle"
            size="sm"
            onClick={() => handleTestConnectivity()}
            disabled={testingId === 'global'}
          >
            <Activity size={14} className={testingId === 'global' ? 'animate-spin text-[#DCC7A1]' : 'text-[#DCC7A1]'} />
            <span>Test Gateway Link</span>
          </LuxuryButton>

          <LuxuryButton variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus size={14} />
            <span>Add UPI Account</span>
          </LuxuryButton>
        </div>
      </div>

      {testResult && (
        <div
          className={`p-3.5 rounded-sm border text-xs flex items-center justify-between ${
            testResult.status === 'HEALTHY'
              ? 'bg-[#1C1916] border-[#DCC7A1]/50 text-[#DCC7A1]'
              : 'bg-[#6F4E37]/25 border-[#6F4E37] text-[#F8F4EE]'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>
              {testResult.message} (Receiver Status: {testResult.status})
            </span>
          </div>
          <button onClick={() => setTestResult(null)} className="hover:text-[#F8F4EE]">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-[#B9AD9D] text-xs">
            Loading configured accounts...
          </div>
        ) : (
          accounts.map((acc) => (
            <TextureCard
              key={acc.id}
              className={`p-5 flex flex-col justify-between ${
                acc.is_primary ? 'border-[#DCC7A1]/70' : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#DCC7A1] flex items-center justify-center">
                      <QrCode size={18} />
                    </div>
                    <div>
                      <div className="font-serif text-base text-[#F8F4EE]">{acc.account_name}</div>
                      <div className="text-[11px] font-mono text-[#DCC7A1]">{acc.account_identifier}</div>
                    </div>
                  </div>

                  {acc.is_primary && (
                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono bg-[#DCC7A1] text-[#11100E] font-medium">
                      PRIMARY
                    </span>
                  )}
                </div>

                <div className="p-3.5 rounded-sm bg-[#11100E] border border-[#3B3027] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#B9AD9D]">Bank Name:</span>
                    <span className="font-medium text-[#F8F4EE]">{acc.bank_name || 'HDFC / ICICI'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#B9AD9D]">Mode:</span>
                    <span className="font-mono text-[#F8F4EE]">{acc.provider_type}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#B9AD9D]">Receiver Status:</span>
                    <span className="font-mono text-[11px] font-medium text-[#DCC7A1]">
                      {acc.connectivity_status}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-[10px] font-mono text-[#B9AD9D] truncate">
                  <span className="text-[#6F4E37]">QR Payload: </span>
                  {acc.qr_data_string}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[#3B3027] flex items-center justify-between text-xs">
                <button
                  onClick={() => handleToggle(acc.id, acc.is_active)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-medium border transition-colors ${
                    acc.is_active
                      ? 'bg-[#6F4E37]/20 border-[#6F4E37] text-[#E7D5B5] hover:bg-[#6F4E37]/35'
                      : 'bg-[#11100E] border-[#DCC7A1]/50 text-[#DCC7A1] hover:bg-[#DCC7A1]/10'
                  }`}
                >
                  <Power size={13} />
                  <span>{acc.is_active ? 'Disable' : 'Enable'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    disabled={testingId === acc.id}
                    onClick={() => handleTestConnectivity(acc.id)}
                    className="p-1.5 rounded-sm bg-[#11100E] border border-[#3B3027] hover:border-[#DCC7A1] text-[#B9AD9D] hover:text-[#DCC7A1] transition-colors"
                    title="Test Connectivity"
                  >
                    <RefreshCw size={13} className={testingId === acc.id ? 'animate-spin' : ''} />
                  </button>

                  {!acc.is_primary && (
                    <button
                      onClick={() => handleSetPrimary(acc.id)}
                      className="px-2.5 py-1 rounded-sm bg-[#11100E] border border-[#3B3027] hover:border-[#DCC7A1] text-[#F8F4EE] font-medium"
                    >
                      Make Primary
                    </button>
                  )}
                </div>
              </div>
            </TextureCard>
          ))
        )}
      </div>

      <TextureCard className="p-6 space-y-3 text-xs">
        <h3 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
          <Info size={16} className="text-[#DCC7A1]" />
          <span>Official YouPI Gateway Specification &amp; Unsupported Operations Documentation</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-[#B9AD9D]">
          <div className="space-y-1.5">
            <div className="font-medium text-[#DCC7A1]">Supported Gateway Capabilities:</div>
            <ul className="list-disc list-inside space-y-1 text-[11px] font-light">
              <li>Autonomous dynamic QR stand generation with authoritative Decimal pricing.</li>
              <li>Dual observer verification via SMS parser and network telemetry.</li>
              <li>Cryptographic HMAC-SHA256 signature verification (V1 &amp; V2 with timestamp replay defense).</li>
              <li>Session timeout auto-expiration and slot release.</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <div className="font-medium text-[#E7D5B5]">Documented Unsupported Operations:</div>
            <ul className="list-disc list-inside space-y-1 text-[11px] font-light">
              <li>Automated bank refund APIs are NOT supported by YouPI-PG sovereign architecture.</li>
              <li>Private banking API keys are not exposed over the REST interface.</li>
              <li>Credit card tokenization / recurring auto-debit is unsupported.</li>
              <li>Direct NPCI switch routing is unsupported (operates as observer gateway).</li>
            </ul>
          </div>
        </div>
      </TextureCard>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
              <h3 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
                <QrCode size={18} className="text-[#DCC7A1]" />
                <span>Configure New UPI Account</span>
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-3.5 text-xs">
              <LuxuryInput
                label="Virtual Payment Address (VPA / UPI ID) *"
                type="text"
                placeholder="e.g. jyotieng@okaxis or business@icici"
                value={vpaId}
                onChange={(e) => setVpaId(e.target.value)}
                className="font-mono"
                required
              />

              <LuxuryInput
                label="Account Display Name *"
                type="text"
                placeholder="e.g. JyotiMirrors Primary"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                required
              />

              <LuxuryInput
                label="Bank Name"
                type="text"
                placeholder="e.g. ICICI Bank Corporate"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="primaryCheck"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded-sm bg-[#11100E] border-[#3B3027] accent-[#DCC7A1]"
                />
                <label htmlFor="primaryCheck" className="text-[#B9AD9D] cursor-pointer select-none">
                  Set as Primary Checkout UPI Account
                </label>
              </div>

              <LuxuryInput
                label="Confirm Admin Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password to add UPI account"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#3B3027]">
                <LuxuryButton type="button" variant="subtle" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </LuxuryButton>
                <LuxuryButton type="submit" variant="primary" size="sm" disabled={adding}>
                  {adding ? 'Saving...' : 'Save UPI Account'}
                </LuxuryButton>
              </div>
            </form>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
