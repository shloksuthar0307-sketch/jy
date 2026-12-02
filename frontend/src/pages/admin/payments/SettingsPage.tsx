import React, { useState, useEffect } from 'react';
import {
  Settings,
  Shield,
  Key,
  Globe,
  Bell,
  Database,
  Lock,
  Save,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Info
} from 'lucide-react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { SystemSettingsData } from '../../../types/paymentAdmin';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Form states for editable fields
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
          payment_expiration_minutes: Number(expirationMinutes)
        },
        notifications: {
          notify_on_reconciliation: notifyRecon,
          notify_on_tamper_attempt: notifyTamper,
          notify_on_gateway_downtime: notifyDowntime,
        },
        reason: reason.trim() || 'Updated payment gateway operational settings'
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
      <div className="flex items-center justify-center p-16 text-slate-400">
        Loading gateway configuration...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Gateway Configuration & Security Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Parameters for YouPI-PG sovereign gateway, masked credentials, cryptographic policies, and alert hooks.
          </p>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-3 text-sm">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: General Settings */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
          <div className="flex items-center gap-2.5 text-white font-semibold text-sm pb-3 border-b border-slate-800">
            <Globe className="w-4 h-4 text-blue-400" />
            <h3>General Gateway Parameters</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Gateway Engine</label>
              <input
                type="text"
                disabled
                value={settings?.general.gateway_name || 'YouPI-PG Sovereign UPI Gateway'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-medium cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Default Settlement Currency</label>
              <input
                type="text"
                disabled
                value={settings?.general.default_currency || 'INR (Indian Rupee)'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-medium cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">
                Payment Expiration Window (Minutes)
              </label>
              <input
                type="number"
                min={5}
                max={120}
                value={expirationMinutes}
                onChange={(e) => setExpirationMinutes(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-medium focus:outline-none focus:border-blue-500"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Dynamic UPI QR payment sessions expire after this window if unobserved.
              </span>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Commerce Operating Mode</label>
              <input
                type="text"
                disabled
                value={settings?.general.selling_mode || 'DIRECT_UPI_AND_CATALOG'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-medium cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Section 2: API Configuration (Masked Secrets) */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5 text-white font-semibold text-sm">
              <Key className="w-4 h-4 text-purple-400" />
              <h3>API Connection & Cryptographic Credentials</h3>
            </div>
            <span className="text-[11px] text-purple-400 bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-500/20 font-mono">
              Masked for Security
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Gateway Payment API Base URL</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.base_url || 'http://localhost:6100'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Checkout Portal URL</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.checkout_url || 'http://localhost:7000'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Merchant Identifier</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.merchant_id || 'jyoti_engineering'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Inbound Webhook Endpoint</label>
              <input
                type="text"
                disabled
                value={settings?.api_configuration.webhook_endpoint || '/api/v1/payments/youpipg/webhook/'}
                className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Merchant Encryption Key</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  value={settings?.api_configuration.masked_merchant_key || '••••••••••••••••'}
                  className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-400 font-mono tracking-widest cursor-not-allowed"
                />
                <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              </div>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Webhook Secret (HMAC SHA-256)</label>
              <div className="relative">
                <input
                  type="text"
                  disabled
                  value={settings?.api_configuration.masked_webhook_secret || '••••••••••••••••'}
                  className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-slate-400 font-mono tracking-widest cursor-not-allowed"
                />
                <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex items-start gap-2.5 text-xs text-slate-400">
            <Info className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
            <span>
              Cryptographic keys and webhook shared secrets are governed via server environment variables (.env)
              and never transmitted across the browser layer in plaintext to prevent credential interception.
            </span>
          </div>
        </div>

        {/* Section 3: Security & Cryptographic Invariants */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
          <div className="flex items-center gap-2.5 text-white font-semibold text-sm pb-3 border-b border-slate-800">
            <Shield className="w-4 h-4 text-emerald-400" />
            <h3>Security Policies & Anti-Fraud Invariants</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-slate-950/70 border border-emerald-900/30 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-semibold text-white block">HMAC-SHA256 Signature Verification</span>
                <span className="text-[11px] text-slate-400">Enforced on all inbound webhook delivery payloads</span>
              </div>
              <span className="text-emerald-400 font-bold font-mono">ACTIVE</span>
            </div>

            <div className="p-3.5 bg-slate-950/70 border border-emerald-900/30 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-semibold text-white block">Replay Attack Protection</span>
                <span className="text-[11px] text-slate-400">Window threshold of 300 seconds</span>
              </div>
              <span className="text-emerald-400 font-bold font-mono">ACTIVE</span>
            </div>

            <div className="p-3.5 bg-slate-950/70 border border-emerald-900/30 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-semibold text-white block">Amount Tamper Defense</span>
                <span className="text-[11px] text-slate-400">Exact Decimal string comparison against Order Total</span>
              </div>
              <span className="text-emerald-400 font-bold font-mono">ACTIVE</span>
            </div>

            <div className="p-3.5 bg-slate-950/70 border border-emerald-900/30 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-semibold text-white block">Independent Settlement Gate</span>
                <span className="text-[11px] text-slate-400">OBSERVED_SUCCESS != Final bank settlement</span>
              </div>
              <span className="text-emerald-400 font-bold font-mono">ENFORCED</span>
            </div>
          </div>
        </div>

        {/* Section 4: Notification Settings */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
          <div className="flex items-center gap-2.5 text-white font-semibold text-sm pb-3 border-b border-slate-800">
            <Bell className="w-4 h-4 text-amber-400" />
            <h3>Notification & Alert Triggers</h3>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl cursor-pointer hover:bg-slate-800/30 transition-colors">
              <div>
                <span className="font-medium text-white block">Reconciliation Completion Alerts</span>
                <span className="text-[11px] text-slate-400">Notify payment admins when bank settlements are confirmed</span>
              </div>
              <input
                type="checkbox"
                checked={notifyRecon}
                onChange={(e) => setNotifyRecon(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0 bg-slate-900 border-slate-700"
              />
            </label>

            <label className="flex items-center justify-between p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl cursor-pointer hover:bg-slate-800/30 transition-colors">
              <div>
                <span className="font-medium text-white block">Tamper & Fraud Alerts</span>
                <span className="text-[11px] text-slate-400">Trigger immediate high-priority alerts upon webhook signature mismatches</span>
              </div>
              <input
                type="checkbox"
                checked={notifyTamper}
                onChange={(e) => setNotifyTamper(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0 bg-slate-900 border-slate-700"
              />
            </label>

            <label className="flex items-center justify-between p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl cursor-pointer hover:bg-slate-800/30 transition-colors">
              <div>
                <span className="font-medium text-white block">Gateway Downtime Warnings</span>
                <span className="text-[11px] text-slate-400">Broadcast warning if YouPI-PG fails consecutive health heartbeats</span>
              </div>
              <input
                type="checkbox"
                checked={notifyDowntime}
                onChange={(e) => setNotifyDowntime(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0 bg-slate-900 border-slate-700"
              />
            </label>
          </div>
        </div>

        {/* Audit Reason & Save Action */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-sm space-y-4">
          <div>
            <label className="text-xs text-slate-300 block mb-1 font-medium">
              Audit Log Justification <span className="text-slate-500">(Optional)</span>
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Updated session expiration for festival campaign..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Applying...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
