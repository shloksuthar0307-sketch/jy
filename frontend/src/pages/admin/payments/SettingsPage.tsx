import React, { useState, useEffect } from 'react';
import { Settings, Shield, Key, Globe, Bell, Lock, Save, CheckCircle, AlertCircle, Info } from 'lucide-react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { SystemSettingsData } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton, luxuryInputClassName } from '../../../components/cult';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [expirationMinutes, setExpirationMinutes] = useState<number>(15);
  const [notifyRecon, setNotifyRecon] = useState(true);
  const [notifyTamper, setNotifyTamper] = useState(true);
  const [notifyDowntime, setNotifyDowntime] = useState(true);
  const [reason, setReason] = useState('');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getSettings();
      setSettings(res.data);
      if (res.data.general?.payment_expiration_minutes) {
        setExpirationMinutes(res.data.general.payment_expiration_minutes);
      }
      if (res.data.notifications) {
        setNotifyRecon(res.data.notifications.notify_on_reconciliation);
        setNotifyTamper(res.data.notifications.notify_on_tamper_attempt);
        setNotifyDowntime(res.data.notifications.notify_on_gateway_downtime);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      await paymentAdminApi.updateSettings({
        general: {
          payment_expiration_minutes: Number(expirationMinutes),
        },
        notifications: {
          notify_on_reconciliation: notifyRecon,
          notify_on_tamper_attempt: notifyTamper,
          notify_on_gateway_downtime: notifyDowntime,
        },
        reason: reason.trim() || 'Updated payment gateway operational settings',
      });
      setSaveSuccess('Configuration updated successfully and logged in append-only audit ledger.');
      setReason('');
      fetchSettings();
    } catch (err: any) {
      setSaveError(err.response?.data?.error || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-xs text-[#B9AD9D]">
        Loading gateway configuration...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-sm bg-[#1C1916] text-[#DCC7A1] border border-[#3B3027]">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
            Gateway Configuration &amp; Security Settings
          </h1>
          <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
            Parameters for YouPI-PG sovereign gateway, masked credentials, cryptographic policies, and alert hooks.
          </p>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-sm bg-[#1C1916] border border-[#DCC7A1]/50 text-[#DCC7A1] flex items-center gap-3 text-xs">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div className="p-4 rounded-sm bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] flex items-center gap-3 text-xs">
          <AlertCircle className="w-4 h-4 text-[#DCC7A1] flex-shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <TextureCard className="p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[#F8F4EE] font-serif text-lg pb-3 border-b border-[#3B3027]">
            <Globe className="w-4 h-4 text-[#DCC7A1]" />
            <h3>General Gateway Parameters</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Gateway Engine</label>
              <input
                type="text"
                disabled
                value={settings?.general.gateway_name || 'YouPI-PG Sovereign UPI Gateway'}
                className={`${luxuryInputClassName} opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Default Settlement Currency</label>
              <input
                type="text"
                disabled
                value={settings?.general.default_currency || 'INR (Indian Rupee)'}
                className={`${luxuryInputClassName} opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Payment Expiration Window (Minutes)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={expirationMinutes}
                onChange={(e) => setExpirationMinutes(Number(e.target.value))}
                className={luxuryInputClassName}
              />
              <span className="text-[11px] text-[#B9AD9D] mt-1 block font-light">
                Dynamic UPI QR payment sessions expire after this window if unobserved.
              </span>
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Commerce Operating Mode</label>
              <input
                type="text"
                disabled
                value={settings?.general.selling_mode || 'DIRECT_UPI_AND_CATALOG'}
                className={`${luxuryInputClassName} opacity-75 cursor-not-allowed`}
              />
            </div>
          </div>
        </TextureCard>

        <TextureCard className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#3B3027]">
            <div className="flex items-center gap-2.5 text-[#F8F4EE] font-serif text-lg">
              <Key className="w-4 h-4 text-[#DCC7A1]" />
              <h3>API Connection &amp; Cryptographic Credentials</h3>
            </div>
            <span className="text-[10px] text-[#DCC7A1] bg-[#11100E] px-2.5 py-0.5 rounded-sm border border-[#3B3027] font-mono">
              Masked for Security
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Gateway Payment API Base URL</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.base_url || 'http://localhost:6100'}
                className={`${luxuryInputClassName} font-mono opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Checkout Portal URL</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.checkout_url || 'http://localhost:7000'}
                className={`${luxuryInputClassName} font-mono opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Merchant Identifier</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.merchant_id || 'jyoti_engineering'}
                className={`${luxuryInputClassName} font-mono opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Inbound Webhook Endpoint</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.webhook_endpoint || '/api/v1/payments/youpipg/webhook/'}
                className={`${luxuryInputClassName} font-mono opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Merchant Encryption Key</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  value={settings?.api_configuration.masked_merchant_key || '••••••••••••••••'}
                  className={`${luxuryInputClassName} font-mono tracking-widest opacity-75 cursor-not-allowed`}
                />
                <Lock className="w-3.5 h-3.5 text-[#B9AD9D] absolute right-3 top-2.5" />
              </div>
            </div>
            <div>
              <label className="text-[#B9AD9D] block mb-1.5">Webhook Secret (HMAC SHA-256)</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  value={settings?.api_configuration.masked_webhook_secret || '••••••••••••••••'}
                  className={`${luxuryInputClassName} font-mono tracking-widest opacity-75 cursor-not-allowed`}
                />
                <Lock className="w-3.5 h-3.5 text-[#B9AD9D] absolute right-3 top-2.5" />
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-[#11100E] border border-[#3B3027] rounded-sm flex items-start gap-2.5 text-xs text-[#B9AD9D] font-light">
            <Info className="w-4 h-4 text-[#DCC7A1] flex-shrink-0 mt-0.5" />
            <span>
              Cryptographic keys and webhook shared secrets are governed via server environment variables (.env) and never transmitted across the browser layer in plaintext to prevent credential interception.
            </span>
          </div>
        </TextureCard>

        <TextureCard className="p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[#F8F4EE] font-serif text-lg pb-3 border-b border-[#3B3027]">
            <Shield className="w-4 h-4 text-[#DCC7A1]" />
            <h3>Security Policies &amp; Anti-Fraud Invariants</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {[
              {
                title: 'HMAC-SHA256 Signature Verification',
                desc: 'Enforced on all inbound webhook delivery payloads',
                badge: 'ACTIVE',
              },
              {
                title: 'Replay Attack Protection',
                desc: 'Window threshold of 300 seconds',
                badge: 'ACTIVE',
              },
              {
                title: 'Amount Tamper Defense',
                desc: 'Exact Decimal string comparison against Order Total',
                badge: 'ACTIVE',
              },
              {
                title: 'Independent Settlement Gate',
                desc: 'OBSERVED_SUCCESS != Final bank settlement',
                badge: 'ENFORCED',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-3.5 bg-[#11100E] border border-[#3B3027] rounded-sm flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-medium text-[#F8F4EE] block">{item.title}</span>
                  <span className="text-[11px] text-[#B9AD9D] font-light">{item.desc}</span>
                </div>
                <span className="text-[#DCC7A1] font-medium font-mono text-[11px]">{item.badge}</span>
              </div>
            ))}
          </div>
        </TextureCard>

        <TextureCard className="p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[#F8F4EE] font-serif text-lg pb-3 border-b border-[#3B3027]">
            <Bell className="w-4 h-4 text-[#DCC7A1]" />
            <h3>Notification &amp; Alert Triggers</h3>
          </div>

          <div className="space-y-3 text-xs">
            {[
              {
                title: 'Reconciliation Completion Alerts',
                desc: 'Notify payment admins when bank settlements are confirmed',
                checked: notifyRecon,
                onChange: setNotifyRecon,
              },
              {
                title: 'Tamper & Fraud Alerts',
                desc: 'Trigger immediate high-priority alerts upon webhook signature mismatches',
                checked: notifyTamper,
                onChange: setNotifyTamper,
              },
              {
                title: 'Gateway Downtime Warnings',
                desc: 'Broadcast warning if YouPI-PG fails consecutive health heartbeats',
                checked: notifyDowntime,
                onChange: setNotifyDowntime,
              },
            ].map((item) => (
              <label
                key={item.title}
                className="flex items-center justify-between p-3.5 bg-[#11100E] border border-[#3B3027] rounded-sm cursor-pointer hover:border-[#6F4E37] transition-colors"
              >
                <div>
                  <span className="font-medium text-[#F8F4EE] block">{item.title}</span>
                  <span className="text-[11px] text-[#B9AD9D] font-light">{item.desc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="w-4 h-4 rounded-sm accent-[#DCC7A1]"
                />
              </label>
            ))}
          </div>
        </TextureCard>

        <TextureCard className="p-6 space-y-4">
          <div>
            <label className="text-xs text-[#B9AD9D] block mb-1.5 font-medium">
              Audit Log Justification <span className="text-[#6F4E37]">(Optional)</span>
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Updated session expiration for festival campaign..."
              className={luxuryInputClassName}
            />
          </div>

          <div className="flex justify-end">
            <LuxuryButton type="submit" variant="primary" size="md" disabled={saving}>
              <Save className="w-4 h-4" />
              <span>{saving ? 'Applying...' : 'Save Settings'}</span>
            </LuxuryButton>
          </div>
        </TextureCard>
      </form>
    </div>
  );
};
