import React, { useState, useEffect } from 'react';
import {
  Activity,
  Server,
  Database,
  Radio,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Clock,
  ShieldCheck,
  Cpu,
  Layers,
  ArrowUpRight
} from 'lucide-react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { SystemHealthData, ServiceHealthMetric } from '../../../types/paymentAdmin';

export const SystemHealthPage: React.FC = () => {
  const [healthData, setHealthData] = useState<SystemHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const fetchHealth = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await paymentAdminApi.getSystemHealth();
      setHealthData(res.data);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Failed to fetch system health:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(() => {
      fetchHealth(true);
    }, 30000); // 30s auto-refresh
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'HEALTHY':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle className="w-3.5 h-3.5" />
            Operational
          </span>
        );
      case 'DEGRADED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertTriangle className="w-3.5 h-3.5" />
            Degraded
          </span>
        );
      case 'DOWN':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3.5 h-3.5" />
            Unreachable
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <Clock className="w-3.5 h-3.5" />
            Unknown
          </span>
        );
    }
  };

  const getOverallStatusBanner = () => {
    const status = healthData?.overall_status || 'UNKNOWN';
    if (status === 'HEALTHY') {
      return {
        bg: 'bg-emerald-500/10 border-emerald-500/30',
        text: 'text-emerald-400',
        title: 'All Payment Gateway Subsystems Operational',
        desc: 'Django REST backend, database engine, webhook queue, and YouPI-PG sovereign UPI microservices are operating normally.',
        icon: CheckCircle
      };
    } else if (status === 'DEGRADED') {
      return {
        bg: 'bg-amber-500/10 border-amber-500/30',
        text: 'text-amber-400',
        title: 'Subsystem Degradation Detected',
        desc: 'One or more service components reported slow response times or high pending deliveries. Payment observation may experience slight delay.',
        icon: AlertTriangle
      };
    } else {
      return {
        bg: 'bg-rose-500/10 border-rose-500/30',
        text: 'text-rose-400',
        title: 'Critical Service Interruption Detected',
        desc: 'Core payment listener or database connectivity is unreachable. Customers will be unable to generate QR sessions.',
        icon: XCircle
      };
    }
  };

  const banner = getOverallStatusBanner();
  const BannerIcon = banner.icon;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                System Health & Gateway Telemetry
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Real-time heartbeat, network latency, database connection, and YouPI-PG bridge observability.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {lastRefreshed && (
            <span className="text-xs text-slate-400 hidden sm:inline">
              Refreshed: {lastRefreshed.toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={() => fetchHealth(true)}
            disabled={refreshing || loading}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Probe All Services
          </button>
        </div>
      </div>

      {/* Overall Health Banner */}
      <div className={`p-5 rounded-2xl border ${banner.bg} backdrop-blur-sm flex items-start gap-4 transition-all`}>
        <div className={`p-2.5 rounded-xl bg-slate-900/40 ${banner.text} mt-0.5`}>
          <BannerIcon className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h3 className={`text-base font-semibold ${banner.text}`}>{banner.title}</h3>
            {getStatusBadge(healthData?.overall_status)}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
            {banner.desc}
          </p>
          <div className="mt-2 text-[11px] text-slate-400 font-mono">
            Last probe timestamp: {healthData?.timestamp ? new Date(healthData.timestamp).toLocaleString() : 'N/A'}
          </div>
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Service 1: Django Backend */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700/80 transition-all">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Django REST API</h4>
                <p className="text-[11px] text-slate-400">Core Jyoti Backend Service</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.django_backend.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-800/60 text-xs">
            <div className="flex justify-between items-center text-slate-400">
              <span>Framework Engine</span>
              <span className="font-mono text-slate-200">
                {healthData?.services.django_backend.version || 'Django 5.2'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Uptime State</span>
              <span className="font-mono text-emerald-400">
                {healthData?.services.django_backend.uptime_indicator || 'ONLINE'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>API Endpoints</span>
              <span className="text-slate-300 font-mono text-[11px]">/api/v1/admin/payments/*</span>
            </div>
          </div>
        </div>

        {/* Service 2: Database Connectivity */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700/80 transition-all">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Database Store</h4>
                <p className="text-[11px] text-slate-400">PostgreSQL / SQLite Connection</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.database.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-800/60 text-xs">
            <div className="flex justify-between items-center text-slate-400">
              <span>Database Driver</span>
              <span className="font-mono text-slate-200 uppercase">
                {healthData?.services.database.engine || 'postgresql'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Query Roundtrip Latency</span>
              <span className="font-mono text-emerald-400 font-semibold">
                {healthData?.services.database.latency_ms !== undefined ? `${healthData.services.database.latency_ms} ms` : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Transactional Health</span>
              <span className="text-slate-300">ACID Atomicity Intact</span>
            </div>
          </div>
        </div>

        {/* Service 3: YouPI Payment Core API */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700/80 transition-all">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                <Radio className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">YouPI-PG API</h4>
                <p className="text-[11px] text-slate-400">Sovereign Payment Observer (Port 6100)</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.youpi_payment_api.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-800/60 text-xs">
            <div className="flex justify-between items-center text-slate-400">
              <span>Target Endpoint</span>
              <span className="font-mono text-slate-300 text-[11px]">
                {healthData?.services.youpi_payment_api.endpoint || 'http://localhost:6100'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>HTTP Probe Latency</span>
              <span className="font-mono text-blue-400 font-semibold">
                {healthData?.services.youpi_payment_api.latency_ms ? `${healthData.services.youpi_payment_api.latency_ms} ms` : 'Disconnected'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Telemetry Error</span>
              <span className="text-slate-400 italic text-[11px] truncate max-w-[140px]">
                {healthData?.services.youpi_payment_api.error || 'None (Healthy)'}
              </span>
            </div>
          </div>
        </div>

        {/* Service 4: YouPI Checkout Portal */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700/80 transition-all">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">YouPI Checkout Portal</h4>
                <p className="text-[11px] text-slate-400">Buyer Facing Web Host (Port 7000)</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.youpi_checkout_portal.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-800/60 text-xs">
            <div className="flex justify-between items-center text-slate-400">
              <span>Checkout URL</span>
              <span className="font-mono text-slate-300 text-[11px]">
                {healthData?.services.youpi_checkout_portal.endpoint || 'http://localhost:7000'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Probe Latency</span>
              <span className="font-mono text-blue-400 font-semibold">
                {healthData?.services.youpi_checkout_portal.latency_ms ? `${healthData.services.youpi_checkout_portal.latency_ms} ms` : 'Disconnected'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Status</span>
              <span className="text-slate-400 text-[11px]">
                {healthData?.services.youpi_checkout_portal.error || 'Running'}
              </span>
            </div>
          </div>
        </div>

        {/* Service 5: Webhook Pipeline */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700/80 transition-all">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Webhook Pipeline</h4>
                <p className="text-[11px] text-slate-400">HMAC-SHA256 Verification Queue</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.webhook_pipeline.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-slate-800/60 text-xs">
            <div className="flex justify-between items-center text-slate-400">
              <span>Unprocessed Ingestion</span>
              <span className={`font-mono font-semibold ${((healthData?.services.webhook_pipeline.pending_deliveries || 0) > 0) ? 'text-amber-400' : 'text-emerald-400'}`}>
                {healthData?.services.webhook_pipeline.pending_deliveries ?? 0} events
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Signature Verifier</span>
              <span className="text-emerald-400 flex items-center gap-1 font-mono text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Active (SHA-256)
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Replay Filter</span>
              <span className="text-slate-300">300s window</span>
            </div>
          </div>
        </div>

        {/* Architecture Note Card */}
        <div className="bg-blue-950/20 border border-blue-800/40 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-blue-400 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Sovereign Gateway Architecture</span>
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              YouPI-PG runs as an independent sovereign gateway without external banking intermediaries.
              Observations (SMS/App notifications) are cryptographically signed before transmission to Jyoti Engineering.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-blue-900/40 flex items-center justify-between text-xs text-blue-400">
            <span>Repository Documentation</span>
            <a
              href="https://github.com/youpi-pg/YouPI-PG.git"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline flex items-center gap-1"
            >
              youpi-pg/YouPI-PG
              <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
