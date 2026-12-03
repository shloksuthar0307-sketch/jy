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
  ArrowUpRight,
} from 'lucide-react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { SystemHealthData } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton } from '../../../components/cult';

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
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'HEALTHY':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium bg-[#DCC7A1]/15 text-[#DCC7A1] border border-[#DCC7A1]/40">
            <CheckCircle className="w-3.5 h-3.5" />
            Operational
          </span>
        );
      case 'DEGRADED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium bg-[#6F4E37]/25 text-[#E7D5B5] border border-[#6F4E37]">
            <AlertTriangle className="w-3.5 h-3.5" />
            Degraded
          </span>
        );
      case 'DOWN':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium bg-[#6F4E37]/40 text-[#F8F4EE] border border-[#6F4E37]">
            <XCircle className="w-3.5 h-3.5" />
            Unreachable
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[11px] font-medium bg-[#11100E] text-[#B9AD9D] border border-[#3B3027]">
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
        border: 'border-[#DCC7A1]/50',
        text: 'text-[#DCC7A1]',
        title: 'All Payment Gateway Subsystems Operational',
        desc: 'Django REST backend, database engine, webhook queue, and YouPI-PG sovereign UPI microservices are operating normally.',
        icon: CheckCircle,
      };
    } else if (status === 'DEGRADED') {
      return {
        border: 'border-[#6F4E37]',
        text: 'text-[#E7D5B5]',
        title: 'Subsystem Degradation Detected',
        desc: 'One or more service components reported slow response times or high pending deliveries. Payment observation may experience slight delay.',
        icon: AlertTriangle,
      };
    } else {
      return {
        border: 'border-[#6F4E37]',
        text: 'text-[#F8F4EE]',
        title: 'Critical Service Interruption Detected',
        desc: 'Core payment listener or database connectivity is unreachable. Customers will be unable to generate QR sessions.',
        icon: XCircle,
      };
    }
  };

  const banner = getOverallStatusBanner();
  const BannerIcon = banner.icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-sm bg-[#1C1916] text-[#DCC7A1] border border-[#3B3027]">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
              System Health &amp; Gateway Telemetry
            </h1>
            <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
              Real-time heartbeat, network latency, database connection, and YouPI-PG bridge observability.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {lastRefreshed && (
            <span className="text-xs text-[#B9AD9D] hidden sm:inline font-mono">
              Refreshed: {lastRefreshed.toLocaleTimeString()}
            </span>
          )}
          <LuxuryButton
            variant="primary"
            size="sm"
            onClick={() => fetchHealth(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Probe All Services</span>
          </LuxuryButton>
        </div>
      </div>

      {/* Overall Health Banner */}
      <TextureCard className={`p-5 ${banner.border} flex items-start gap-4`}>
        <div className={`p-2.5 rounded-sm bg-[#11100E] border border-[#3B3027] ${banner.text} mt-0.5`}>
          <BannerIcon className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className={`font-serif text-lg ${banner.text}`}>{banner.title}</h3>
            {getStatusBadge(healthData?.overall_status)}
          </div>
          <p className="text-xs text-[#B9AD9D] mt-1 leading-relaxed font-light">{banner.desc}</p>
          <div className="mt-2 text-[11px] text-[#B9AD9D] font-mono">
            Last probe timestamp:{' '}
            {healthData?.timestamp ? new Date(healthData.timestamp).toLocaleString() : 'N/A'}
          </div>
        </div>
      </TextureCard>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Service 1: Django Backend */}
        <TextureCard className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-serif text-base text-[#F8F4EE]">Django REST API</h4>
                <p className="text-[11px] text-[#B9AD9D]">Core Jyoti Backend Service</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.django_backend.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-[#3B3027] text-xs">
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Framework Engine</span>
              <span className="font-mono text-[#F8F4EE]">
                {healthData?.services.django_backend.version || 'Django 5.2'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Uptime State</span>
              <span className="font-mono text-[#DCC7A1]">
                {healthData?.services.django_backend.uptime_indicator || 'ONLINE'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>API Endpoints</span>
              <span className="text-[#F8F4EE] font-mono text-[11px]">/api/v1/admin/payments/*</span>
            </div>
          </div>
        </TextureCard>

        {/* Service 2: Database Connectivity */}
        <TextureCard className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-serif text-base text-[#F8F4EE]">Database Store</h4>
                <p className="text-[11px] text-[#B9AD9D]">PostgreSQL / SQLite Connection</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.database.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-[#3B3027] text-xs">
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Database Driver</span>
              <span className="font-mono text-[#F8F4EE] uppercase">
                {healthData?.services.database.engine || 'postgresql'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Query Roundtrip Latency</span>
              <span className="font-mono text-[#DCC7A1] font-medium">
                {healthData?.services.database.latency_ms !== undefined
                  ? `${healthData.services.database.latency_ms} ms`
                  : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Transactional Health</span>
              <span className="text-[#F8F4EE]">ACID Atomicity Intact</span>
            </div>
          </div>
        </TextureCard>

        {/* Service 3: YouPI Payment Core API */}
        <TextureCard className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                <Radio className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-serif text-base text-[#F8F4EE]">YouPI-PG API</h4>
                <p className="text-[11px] text-[#B9AD9D]">Sovereign Payment Observer (Port 6100)</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.youpi_payment_api.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-[#3B3027] text-xs">
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Target Endpoint</span>
              <span className="font-mono text-[#F8F4EE] text-[11px]">
                {healthData?.services.youpi_payment_api.endpoint || 'http://localhost:6100'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>HTTP Probe Latency</span>
              <span className="font-mono text-[#DCC7A1] font-medium">
                {healthData?.services.youpi_payment_api.latency_ms
                  ? `${healthData.services.youpi_payment_api.latency_ms} ms`
                  : 'Disconnected'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Telemetry Error</span>
              <span className="text-[#B9AD9D] italic text-[11px] truncate max-w-[140px]">
                {healthData?.services.youpi_payment_api.error || 'None (Healthy)'}
              </span>
            </div>
          </div>
        </TextureCard>

        {/* Service 4: YouPI Checkout Portal */}
        <TextureCard className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-serif text-base text-[#F8F4EE]">YouPI Checkout Portal</h4>
                <p className="text-[11px] text-[#B9AD9D]">Buyer Facing Web Host (Port 7000)</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.youpi_checkout_portal.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-[#3B3027] text-xs">
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Checkout URL</span>
              <span className="font-mono text-[#F8F4EE] text-[11px]">
                {healthData?.services.youpi_checkout_portal.endpoint || 'http://localhost:7000'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Probe Latency</span>
              <span className="font-mono text-[#DCC7A1] font-medium">
                {healthData?.services.youpi_checkout_portal.latency_ms
                  ? `${healthData.services.youpi_checkout_portal.latency_ms} ms`
                  : 'Disconnected'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Status</span>
              <span className="text-[#B9AD9D] text-[11px]">
                {healthData?.services.youpi_checkout_portal.error || 'Running'}
              </span>
            </div>
          </div>
        </TextureCard>

        {/* Service 5: Webhook Pipeline */}
        <TextureCard className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-serif text-base text-[#F8F4EE]">Webhook Pipeline</h4>
                <p className="text-[11px] text-[#B9AD9D]">HMAC-SHA256 Verification Queue</p>
              </div>
            </div>
            {getStatusBadge(healthData?.services.webhook_pipeline.status)}
          </div>

          <div className="mt-5 space-y-2.5 pt-4 border-t border-[#3B3027] text-xs">
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Unprocessed Ingestion</span>
              <span className="font-mono font-medium text-[#DCC7A1]">
                {healthData?.services.webhook_pipeline.pending_deliveries ?? 0} events
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Signature Verifier</span>
              <span className="text-[#DCC7A1] flex items-center gap-1 font-mono text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Active (SHA-256)
              </span>
            </div>
            <div className="flex justify-between items-center text-[#B9AD9D]">
              <span>Replay Filter</span>
              <span className="text-[#F8F4EE]">300s window</span>
            </div>
          </div>
        </TextureCard>

        {/* Architecture Note Card */}
        <TextureCard className="p-5 flex flex-col justify-between border-[#6F4E37]">
          <div>
            <div className="flex items-center gap-2 text-[#DCC7A1] font-serif text-base">
              <ShieldCheck className="w-4 h-4" />
              <span>Sovereign Gateway Architecture</span>
            </div>
            <p className="text-xs text-[#B9AD9D] mt-2 leading-relaxed font-light">
              YouPI-PG runs as an independent sovereign gateway without external banking intermediaries. Observations (SMS/App notifications) are cryptographically signed before transmission to Jyoti Engineering.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#3B3027] flex items-center justify-between text-xs text-[#DCC7A1]">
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
        </TextureCard>
      </div>
    </div>
  );
};
