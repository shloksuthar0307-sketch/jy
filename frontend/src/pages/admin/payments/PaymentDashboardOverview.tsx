import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { DashboardResponse, AnalyticsResponse } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton } from '../../../components/cult';
import {
  TrendingUp,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  Scale,
  IndianRupee,
  Calendar,
  Layers,
  RotateCcw,
  Truck,
  Percent,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

interface PaymentDashboardOverviewProps {
  onNavigate: (sectionId: string) => void;
  onSelectTransaction?: (txId: string) => void;
}

export const PaymentDashboardOverview: React.FC<PaymentDashboardOverviewProps> = ({
  onNavigate,
  onSelectTransaction,
}) => {
  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState<number>(30);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    setIsRefreshing(true);
    setError(null);
    try {
      const [dashRes, analRes] = await Promise.all([
        paymentAdminApi.getDashboard(),
        paymentAdminApi.getAnalytics('30d'),
      ]);
      setDashboardData(dashRes.data);
      setAnalyticsData(analRes.data);
    } catch (err: any) {
      console.error('Failed to load payment dashboard data:', err);
      setError(err?.response?.data?.error || 'Failed to connect to Django payment administration service.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    if (refreshInterval > 0) {
      const timer = setInterval(() => loadData(true), refreshInterval * 1000);
      return () => clearInterval(timer);
    }
  }, [refreshInterval]);

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(val) || 0);

  if (loading && !dashboardData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 bg-[#1C1916] border border-[#3B3027] rounded-sm w-1/3" />
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 bg-[#1C1916] rounded-sm border border-[#3B3027]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 bg-[#1C1916] border border-[#3B3027] rounded-sm lg:col-span-2" />
          <div className="h-80 bg-[#1C1916] border border-[#3B3027] rounded-sm" />
        </div>
      </div>
    );
  }

  const stats = dashboardData?.stats;

  return (
    <div className="space-y-8">
      {/* Top Banner & Refresh Controls */}
      <TextureCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
              Payment Operations Overview
            </h1>
            <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-mono uppercase tracking-wider bg-[#11100E] text-[#DCC7A1] border border-[#6F4E37]">
              Live DB Analytics
            </span>
          </div>
          <p className="text-xs text-[#B9AD9D] mt-1 font-light">
            Real-time financial telemetry connecting JyotiMirrors to YouPI-PG Sovereign UPI gateway.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs bg-[#11100E] px-3 py-2 rounded-sm border border-[#3B3027]">
            <Clock size={14} className="text-[#B9AD9D]" />
            <span className="text-[#B9AD9D]">Refresh:</span>
            <select
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="bg-transparent text-[#F8F4EE] focus:outline-none font-medium cursor-pointer"
            >
              <option value={10} className="bg-[#1C1916]">10s</option>
              <option value={30} className="bg-[#1C1916]">30s</option>
              <option value={60} className="bg-[#1C1916]">60s</option>
              <option value={0} className="bg-[#1C1916]">Manual</option>
            </select>
          </div>

          <LuxuryButton
            variant="primary"
            size="sm"
            onClick={() => loadData(false)}
            disabled={isRefreshing}
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{isRefreshing ? 'Updating...' : 'Refresh'}</span>
          </LuxuryButton>
        </div>
      </TextureCard>

      {error && (
        <div className="p-4 rounded-sm bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-[#DCC7A1]" />
            <span>{error}</span>
          </div>
          <button onClick={() => loadData(false)} className="underline text-[#DCC7A1] hover:text-[#E7D5B5] font-medium">
            Retry Connection
          </button>
        </div>
      )}

      {/* KPI Stat Cards Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <TextureCard className="p-4 border-[#DCC7A1]/50">
            <div className="text-[10px] font-medium text-[#DCC7A1] uppercase tracking-[0.16em] flex items-center justify-between">
              <span>Settled Revenue</span>
              <IndianRupee size={14} className="text-[#DCC7A1]" />
            </div>
            <div className="text-lg sm:text-xl font-serif text-[#F8F4EE] mt-2 truncate">
              {formatINR(stats.total_reconciled_amount)}
            </div>
            <div className="text-[10px] text-[#B9AD9D] mt-1">
              ● {stats.successful_reconciled_payments} bank reconciled
            </div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-[0.16em] flex items-center justify-between">
              <span>Today&apos;s Revenue</span>
              <Calendar size={14} className="text-[#DCC7A1]" />
            </div>
            <div className="text-lg sm:text-xl font-serif text-[#F8F4EE] mt-2 truncate">
              {formatINR(stats.todays_revenue)}
            </div>
            <div className="text-[10px] text-[#B9AD9D] mt-1">Active day settlements</div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-[0.16em] flex items-center justify-between">
              <span>Avg Order Value</span>
              <TrendingUp size={14} className="text-[#DCC7A1]" />
            </div>
            <div className="text-lg sm:text-xl font-serif text-[#F8F4EE] mt-2 truncate">
              {formatINR(stats.average_transaction_value)}
            </div>
            <div className="text-[10px] text-[#B9AD9D] mt-1">Per settled payment</div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-[0.16em] flex items-center justify-between">
              <span>Transactions</span>
              <Layers size={14} className="text-[#DCC7A1]" />
            </div>
            <div className="text-lg sm:text-xl font-serif text-[#F8F4EE] mt-2">
              {stats.total_transactions}
            </div>
            <div className="text-[10px] text-[#B9AD9D] mt-1">
              {stats.total_payment_attempts} gateway attempts
            </div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-[0.16em] flex items-center justify-between">
              <span>Pending Reconcile</span>
              <Scale size={14} className="text-[#DCC7A1]" />
            </div>
            <div className="text-lg sm:text-xl font-serif text-[#DCC7A1] mt-2">
              {stats.pending_reconciliation}
            </div>
            <div className="text-[10px] text-[#B9AD9D] mt-1">Awaiting statement</div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-[0.16em] flex items-center justify-between">
              <span>Success Rate</span>
              <Percent size={14} className="text-[#DCC7A1]" />
            </div>
            <div className="text-lg sm:text-xl font-serif text-[#DCC7A1] mt-2">
              {stats.payment_success_rate}%
            </div>
            <div className="text-[10px] text-[#B9AD9D] mt-1">Failed: {stats.failed_payments}</div>
          </TextureCard>

          {/* Secondary stats row */}
          <TextureCard className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Cash on Delivery</div>
              <div className="text-sm font-medium text-[#F8F4EE] mt-0.5">{stats.cod_orders} orders</div>
              <div className="text-[10px] text-[#DCC7A1] font-mono">{formatINR(stats.cod_amount)}</div>
            </div>
            <Truck size={18} className="text-[#6F4E37]" />
          </TextureCard>

          <TextureCard className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Refunds Issued</div>
              <div className="text-sm font-medium text-[#E7D5B5] mt-0.5">
                {formatINR(stats.refund_amount)}
              </div>
              <div className="text-[10px] text-[#B9AD9D]">Manual NEFT workflow</div>
            </div>
            <RotateCcw size={18} className="text-[#6F4E37]" />
          </TextureCard>

          <TextureCard className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Active Sessions</div>
              <div className="text-sm font-medium text-[#DCC7A1] mt-0.5">
                {stats.pending_payments} pending
              </div>
              <div className="text-[10px] text-[#B9AD9D]">Checkout active</div>
            </div>
            <CreditCard size={18} className="text-[#DCC7A1]" />
          </TextureCard>

          <TextureCard className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Failed Rate</div>
              <div className="text-sm font-medium text-[#E7D5B5] mt-0.5">
                {stats.failed_payments} failed
              </div>
              <div className="text-[10px] text-[#B9AD9D]">Rejected or timed out</div>
            </div>
            <XCircle size={18} className="text-[#6F4E37]" />
          </TextureCard>

          <TextureCard className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Gateway Invariant</div>
              <div className="text-xs font-medium text-[#DCC7A1] mt-0.5">Enforced</div>
              <div className="text-[9px] text-[#B9AD9D]">Observed != Settled</div>
            </div>
            <ShieldCheck size={18} className="text-[#DCC7A1]" />
          </TextureCard>

          <TextureCard className="p-3.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Security Check</div>
              <div className="text-xs font-medium text-[#DCC7A1] mt-0.5">HMAC-SHA256</div>
              <div className="text-[9px] text-[#B9AD9D]">V1 &amp; V2 Anti-Replay</div>
            </div>
            <ShieldCheck size={18} className="text-[#DCC7A1]" />
          </TextureCard>
        </div>
      )}

      {/* Interactive Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TextureCard className="p-5 sm:p-6 lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg text-[#F8F4EE]">Transaction Volume &amp; Revenue</h2>
              <p className="text-[11px] text-[#B9AD9D] font-light">
                Daily actual payment settlement and attempt trends.
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#11100E] border border-[#3B3027] p-1 rounded-sm text-xs">
              {(['daily', 'weekly', 'monthly'] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`px-3 py-1 rounded-sm text-[11px] uppercase tracking-wider font-medium transition-colors ${
                    timeRange === range
                      ? 'bg-[#DCC7A1] text-[#11100E]'
                      : 'text-[#B9AD9D] hover:text-[#F8F4EE]'
                  }`}
                >
                  {range === 'daily' ? 'Daily (30d)' : range}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full flex flex-col justify-end pt-4">
            {timeRange === 'daily' && analyticsData?.daily_series && (
              <div className="h-full flex items-end gap-1.5 sm:gap-2 px-1 border-b border-[#3B3027] pb-2">
                {analyticsData.daily_series.slice(-15).map((d, idx) => {
                  const maxVol = Math.max(...analyticsData.daily_series.map((x) => x.volume), 1);
                  const barHeight = Math.max((d.volume / maxVol) * 180, 8);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div className="absolute -top-14 bg-[#11100E] border border-[#3B3027] px-2.5 py-1 rounded-sm text-[10px] text-[#F8F4EE] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap">
                        <div className="font-medium text-[#DCC7A1]">{d.date}</div>
                        <div>
                          Volume: {d.volume} | Settled: ₹{d.revenue}
                        </div>
                      </div>

                      <div
                        style={{ height: `${barHeight}px` }}
                        className={`w-full rounded-t-sm transition-all ${
                          d.success > 0
                            ? 'bg-[#DCC7A1] group-hover:bg-[#E7D5B5]'
                            : 'bg-[#3B3027]'
                        }`}
                      />
                      <span className="text-[9px] text-[#B9AD9D] font-mono transform -rotate-45 sm:rotate-0 truncate">
                        {d.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {timeRange === 'weekly' && analyticsData?.weekly_revenue && (
              <div className="h-full flex items-end gap-4 px-4 border-b border-[#3B3027] pb-2">
                {analyticsData.weekly_revenue.map((w, idx) => {
                  const maxRev = Math.max(...analyticsData.weekly_revenue.map((x) => x.revenue), 1);
                  const h = Math.max((w.revenue / maxRev) * 180, 8);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div className="absolute -top-10 bg-[#11100E] border border-[#3B3027] px-2.5 py-1 rounded-sm text-[10px] text-[#F8F4EE] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap">
                        {w.label}: ₹{w.revenue}
                      </div>
                      <div
                        style={{ height: `${h}px` }}
                        className="w-full bg-[#DCC7A1] hover:bg-[#E7D5B5] rounded-t-sm transition-all"
                      />
                      <span className="text-[10px] text-[#B9AD9D] font-mono">{w.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {timeRange === 'monthly' && analyticsData?.monthly_revenue && (
              <div className="h-full flex items-end gap-6 px-4 border-b border-[#3B3027] pb-2">
                {analyticsData.monthly_revenue.map((m, idx) => {
                  const maxRev = Math.max(...analyticsData.monthly_revenue.map((x) => x.revenue), 1);
                  const h = Math.max((m.revenue / maxRev) * 180, 8);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div className="absolute -top-10 bg-[#11100E] border border-[#3B3027] px-2.5 py-1 rounded-sm text-[10px] text-[#F8F4EE] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap">
                        {m.month}: ₹{m.revenue}
                      </div>
                      <div
                        style={{ height: `${h}px` }}
                        className="w-full bg-[#6F4E37] hover:bg-[#DCC7A1] rounded-t-sm transition-all"
                      />
                      <span className="text-[10px] text-[#B9AD9D] font-mono">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </TextureCard>

        {/* Payment Method Distribution */}
        <TextureCard className="p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="font-serif text-lg text-[#F8F4EE]">Payment Method Distribution</h2>
            <p className="text-[11px] text-[#B9AD9D] font-light">Share of transactions by provider.</p>
          </div>

          <div className="space-y-4 my-auto">
            {analyticsData?.method_distribution.map((m, idx) => {
              const totalCnt = stats?.total_transactions || 1;
              const pct = Math.round((m.count / totalCnt) * 100);
              const isUpi = m.provider === 'YOUPI_UPI';
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-[#F8F4EE] flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isUpi ? 'bg-[#DCC7A1]' : m.provider === 'COD' ? 'bg-[#6F4E37]' : 'bg-[#B9AD9D]'
                        }`}
                      />
                      {m.provider === 'YOUPI_UPI'
                        ? 'YouPI UPI Sovereign'
                        : m.provider === 'COD'
                        ? 'Cash on Delivery'
                        : m.provider}
                    </span>
                    <span className="text-[#B9AD9D] font-mono">
                      {m.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-sm bg-[#11100E] border border-[#3B3027] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full ${
                        isUpi ? 'bg-[#DCC7A1]' : m.provider === 'COD' ? 'bg-[#6F4E37]' : 'bg-[#B9AD9D]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-[11px] text-[#B9AD9D] font-light">
            <span className="text-[#DCC7A1] font-medium">Note:</span> Cash on Delivery orders remain preserved and isolated from sovereign UPI bank settlements.
          </div>
        </TextureCard>
      </div>

      {/* Quick Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <TextureCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg text-[#F8F4EE]">Recent Transactions</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">
                Latest payment entries recorded in database.
              </p>
            </div>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs text-[#DCC7A1] hover:text-[#E7D5B5] flex items-center gap-1 font-medium"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#3B3027] text-[#B9AD9D] font-medium">
                  <th className="pb-2.5">Order</th>
                  <th className="pb-2.5">Amount</th>
                  <th className="pb-2.5">Method</th>
                  <th className="pb-2.5">Status</th>
                  <th className="pb-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B3027]">
                {dashboardData?.recent_transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-2.5 font-medium text-[#F8F4EE]">{tx.order_number}</td>
                    <td className="py-2.5 font-mono text-[#DCC7A1]">{formatINR(tx.amount)}</td>
                    <td className="py-2.5 text-[#B9AD9D] font-mono text-[11px]">{tx.provider}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-mono border ${
                          tx.status === 'SUCCESS'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : tx.status === 'FAILED'
                            ? 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                            : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => onSelectTransaction?.(tx.id)}
                        className="text-[#B9AD9D] hover:text-[#DCC7A1] font-medium"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TextureCard>

        {/* Flagged Reconciliation Discrepancies */}
        <TextureCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
                <span>Reconciliation Discrepancies</span>
                {dashboardData?.discrepancies.length ? (
                  <span className="px-2 py-0.5 rounded-sm bg-[#6F4E37]/30 border border-[#6F4E37] text-[#DCC7A1] text-[10px] font-mono">
                    {dashboardData.discrepancies.length}
                  </span>
                ) : null}
              </h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">
                Transactions requiring manual review or bank reconciliation.
              </p>
            </div>
            <button
              onClick={() => onNavigate('reconciliation')}
              className="text-xs text-[#DCC7A1] hover:text-[#E7D5B5] flex items-center gap-1 font-medium"
            >
              Reconcile Hub <ChevronRight size={13} />
            </button>
          </div>

          {dashboardData?.discrepancies && dashboardData.discrepancies.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#3B3027] text-[#B9AD9D] font-medium">
                    <th className="pb-2.5">Order</th>
                    <th className="pb-2.5">Amount</th>
                    <th className="pb-2.5">State</th>
                    <th className="pb-2.5">UTR / Reference</th>
                    <th className="pb-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3B3027]">
                  {dashboardData.discrepancies.map((p) => (
                    <tr key={p.id} className="hover:bg-[#11100E]/50">
                      <td className="py-2.5 font-medium text-[#F8F4EE]">{p.order_number}</td>
                      <td className="py-2.5 font-mono text-[#DCC7A1]">{formatINR(p.amount)}</td>
                      <td className="py-2.5">
                        <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-mono bg-[#11100E] text-[#DCC7A1] border border-[#6F4E37]">
                          {p.reconciliation_status}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[#B9AD9D]">
                        {p.utr_number || 'Awaiting'}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => onNavigate('reconciliation')}
                          className="text-[#DCC7A1] hover:underline font-medium"
                        >
                          Resolve
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-[#B9AD9D] text-xs flex flex-col items-center justify-center gap-2">
              <CheckCircle2 size={24} className="text-[#DCC7A1]" />
              <span>No outstanding reconciliation discrepancies. All transactions are matched.</span>
            </div>
          )}
        </TextureCard>
      </div>
    </div>
  );
};
