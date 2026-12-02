import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { DashboardResponse, AnalyticsResponse } from '../../../types/paymentAdmin';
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
  ArrowUpRight,
  ShieldCheck,
  ChevronRight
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
  const [refreshInterval, setRefreshInterval] = useState<number>(30); // 30s auto-refresh
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    setIsRefreshing(true);
    setError(null);
    try {
      const [dashRes, analRes] = await Promise.all([
        paymentAdminApi.getDashboard(),
        paymentAdminApi.getAnalytics('30d')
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
        <div className="h-10 bg-slate-800 rounded w-1/4" />
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-800/60 rounded-xl border border-slate-700/50" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 bg-slate-800/50 rounded-xl lg:col-span-2" />
          <div className="h-80 bg-slate-800/50 rounded-xl" />
        </div>
      </div>
    );
  }

  const stats = dashboardData?.stats;

  return (
    <div className="space-y-8">
      {/* Top Banner & Refresh Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-white">Payment Operations Overview</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              Live DB Analytics
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time financial telemetry connecting Jyoti Engineering to YouPI-PG Sovereign UPI gateway.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Refresh interval selector */}
          <div className="flex items-center gap-2 text-xs bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
            <Clock size={14} className="text-slate-400" />
            <span className="text-slate-400">Refresh:</span>
            <select
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="bg-transparent text-slate-200 focus:outline-none font-medium cursor-pointer"
            >
              <option value={10} className="bg-slate-900">10s</option>
              <option value={30} className="bg-slate-900">30s</option>
              <option value={60} className="bg-slate-900">60s</option>
              <option value={0} className="bg-slate-900">Manual</option>
            </select>
          </div>

          <button
            onClick={() => loadData(false)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-all shadow-sm active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{isRefreshing ? 'Updating...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
          <button onClick={() => loadData(false)} className="underline hover:text-white font-medium">
            Retry Connection
          </button>
        </div>
      )}

      {/* KPI Stat Cards Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {/* Total Reconciled Amount */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/30 shadow-sm relative overflow-hidden">
            <div className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider flex items-center justify-between">
              <span>Settled Revenue</span>
              <IndianRupee size={15} className="text-emerald-400" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-white mt-1.5 truncate">
              {formatINR(stats.total_reconciled_amount)}
            </div>
            <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
              <span className="text-emerald-400">●</span> {stats.successful_reconciled_payments} bank reconciled
            </div>
          </div>

          {/* Today's Revenue */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Today's Revenue</span>
              <Calendar size={15} className="text-blue-400" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-white mt-1.5 truncate">
              {formatINR(stats.todays_revenue)}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Active day settlements
            </div>
          </div>

          {/* Average Transaction Value */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Avg Order Value</span>
              <TrendingUp size={15} className="text-purple-400" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-white mt-1.5 truncate">
              {formatINR(stats.average_transaction_value)}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Per settled payment
            </div>
          </div>

          {/* Total Transactions & Attempts */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Total Transactions</span>
              <Layers size={15} className="text-amber-400" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-white mt-1.5">
              {stats.total_transactions}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              {stats.total_payment_attempts} gateway attempts
            </div>
          </div>

          {/* Pending Reconciliation */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Pending Reconcile</span>
              <Scale size={15} className="text-yellow-400" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-yellow-400 mt-1.5">
              {stats.pending_reconciliation}
            </div>
            <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
              <span>Observed: awaiting statement</span>
            </div>
          </div>

          {/* Success Rate */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Success Rate</span>
              <Percent size={15} className="text-emerald-400" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-emerald-400 mt-1.5">
              {stats.payment_success_rate}%
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Failed: {stats.failed_payments}
            </div>
          </div>

          {/* Secondary stats row */}
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Cash on Delivery</div>
              <div className="text-sm font-bold text-white mt-0.5">{stats.cod_orders} orders</div>
              <div className="text-[10px] text-slate-400 font-mono">{formatINR(stats.cod_amount)}</div>
            </div>
            <Truck size={20} className="text-slate-500" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Refunds Issued</div>
              <div className="text-sm font-bold text-rose-300 mt-0.5">{formatINR(stats.refund_amount)}</div>
              <div className="text-[10px] text-slate-400">Manual NEFT workflow</div>
            </div>
            <RotateCcw size={20} className="text-rose-400/80" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Active Sessions</div>
              <div className="text-sm font-bold text-blue-300 mt-0.5">{stats.pending_payments} pending</div>
              <div className="text-[10px] text-slate-400">Checkout active</div>
            </div>
            <CreditCard size={20} className="text-blue-400/80" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Failed Rate</div>
              <div className="text-sm font-bold text-rose-400 mt-0.5">{stats.failed_payments} failed</div>
              <div className="text-[10px] text-slate-400">Rejected or timed out</div>
            </div>
            <XCircle size={20} className="text-rose-400/80" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Gateway Invariant</div>
              <div className="text-xs font-semibold text-emerald-300 mt-0.5">Enforced</div>
              <div className="text-[9px] text-slate-400">Observed != Settled</div>
            </div>
            <ShieldCheck size={20} className="text-emerald-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Security Check</div>
              <div className="text-xs font-semibold text-teal-300 mt-0.5">HMAC-SHA256</div>
              <div className="text-[9px] text-slate-400">V1 & V2 Anti-Replay</div>
            </div>
            <ShieldCheck size={20} className="text-teal-400" />
          </div>
        </div>
      )}

      {/* Interactive Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Volume & Revenue SVG Chart */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white tracking-wide flex items-center gap-2">
                <span>Transaction Volume & Revenue</span>
              </h2>
              <p className="text-[11px] text-slate-400">Daily actual payment settlement and attempt trends.</p>
            </div>

            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg text-xs">
              <button
                onClick={() => setTimeRange('daily')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  timeRange === 'daily' ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Daily (30d)
              </button>
              <button
                onClick={() => setTimeRange('weekly')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  timeRange === 'weekly' ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Weekly
              </button>
              <button
                onClick={() => setTimeRange('monthly')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  timeRange === 'monthly' ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* SVG Line / Bar Visualization */}
          <div className="h-64 w-full flex flex-col justify-end pt-4">
            {timeRange === 'daily' && analyticsData?.daily_series && (
              <div className="h-full flex items-end gap-1.5 sm:gap-2 px-1 border-b border-slate-800 pb-2">
                {analyticsData.daily_series.slice(-15).map((d, idx) => {
                  const maxVol = Math.max(...analyticsData.daily_series.map((x) => x.volume), 1);
                  const barHeight = Math.max((d.volume / maxVol) * 180, 8);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                      {/* Tooltip */}
                      <div className="absolute -top-14 bg-slate-950 border border-slate-700 px-2 py-1 rounded text-[10px] text-slate-200 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap shadow-xl">
                        <div className="font-semibold text-emerald-400">{d.date}</div>
                        <div>Volume: {d.volume} | Settled: ₹{d.revenue}</div>
                      </div>

                      <div
                        style={{ height: `${barHeight}px` }}
                        className={`w-full rounded-t transition-all ${
                          d.success > 0
                            ? 'bg-gradient-to-t from-emerald-600 to-teal-400 group-hover:brightness-125'
                            : 'bg-slate-700/60'
                        }`}
                      />
                      <span className="text-[9px] text-slate-500 font-mono transform -rotate-45 sm:rotate-0 truncate">
                        {d.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {timeRange === 'weekly' && analyticsData?.weekly_revenue && (
              <div className="h-full flex items-end gap-4 px-4 border-b border-slate-800 pb-2">
                {analyticsData.weekly_revenue.map((w, idx) => {
                  const maxRev = Math.max(...analyticsData.weekly_revenue.map((x) => x.revenue), 1);
                  const h = Math.max((w.revenue / maxRev) * 180, 8);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div className="absolute -top-10 bg-slate-950 border border-slate-700 px-2 py-1 rounded text-[10px] text-slate-200 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap">
                        {w.label}: ₹{w.revenue}
                      </div>
                      <div
                        style={{ height: `${h}px` }}
                        className="w-full bg-gradient-to-t from-blue-600 to-cyan-400 rounded-t group-hover:brightness-125 transition-all"
                      />
                      <span className="text-[10px] text-slate-400 font-mono">{w.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {timeRange === 'monthly' && analyticsData?.monthly_revenue && (
              <div className="h-full flex items-end gap-6 px-4 border-b border-slate-800 pb-2">
                {analyticsData.monthly_revenue.map((m, idx) => {
                  const maxRev = Math.max(...analyticsData.monthly_revenue.map((x) => x.revenue), 1);
                  const h = Math.max((m.revenue / maxRev) * 180, 8);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div className="absolute -top-10 bg-slate-950 border border-slate-700 px-2 py-1 rounded text-[10px] text-slate-200 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10 whitespace-nowrap">
                        {m.month}: ₹{m.revenue}
                      </div>
                      <div
                        style={{ height: `${h}px` }}
                        className="w-full bg-gradient-to-t from-purple-600 to-indigo-400 rounded-t group-hover:brightness-125 transition-all"
                      />
                      <span className="text-[10px] text-slate-400 font-mono">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Payment Method Distribution */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white tracking-wide">Payment Method Distribution</h2>
            <p className="text-[11px] text-slate-400">Share of transactions by provider.</p>
          </div>

          <div className="space-y-3 my-auto">
            {analyticsData?.method_distribution.map((m, idx) => {
              const totalCnt = stats?.total_transactions || 1;
              const pct = Math.round((m.count / totalCnt) * 100);
              const isUpi = m.provider === 'YOUPI_UPI';
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-200 flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isUpi ? 'bg-emerald-400' : m.provider === 'COD' ? 'bg-blue-400' : 'bg-purple-400'
                        }`}
                      />
                      {m.provider === 'YOUPI_UPI'
                        ? 'YouPI UPI Sovereign'
                        : m.provider === 'COD'
                        ? 'Cash on Delivery'
                        : m.provider}
                    </span>
                    <span className="text-slate-400 font-mono">
                      {m.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full ${
                        isUpi ? 'bg-emerald-500' : m.provider === 'COD' ? 'bg-blue-500' : 'bg-purple-500'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-400">
            <span className="text-slate-200 font-semibold">Note:</span> Cash on Delivery orders remain preserved and
            isolated from sovereign UPI bank settlements.
          </div>
        </div>
      </div>

      {/* Quick Tables: Recent Transactions & Webhook Deliveries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white tracking-wide">Recent Transactions</h3>
              <p className="text-[11px] text-slate-400">Latest payment entries recorded in database.</p>
            </div>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium pb-2">
                  <th className="pb-2">Order</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Method</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {dashboardData?.recent_transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 font-medium text-slate-200">{tx.order_number}</td>
                    <td className="py-2.5 font-mono text-slate-300">{formatINR(tx.amount)}</td>
                    <td className="py-2.5 text-slate-400 font-mono text-[11px]">{tx.provider}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium font-mono ${
                          tx.status === 'SUCCESS'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : tx.status === 'FAILED'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => onSelectTransaction?.(tx.id)}
                        className="text-slate-400 hover:text-emerald-400 font-medium"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Flagged Reconciliation Discrepancies */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white tracking-wide flex items-center gap-2">
                <span>Reconciliation Discrepancies</span>
                {dashboardData?.discrepancies.length ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 text-[10px] font-mono">
                    {dashboardData.discrepancies.length}
                  </span>
                ) : null}
              </h3>
              <p className="text-[11px] text-slate-400">Transactions requiring manual review or bank reconciliation.</p>
            </div>
            <button
              onClick={() => onNavigate('reconciliation')}
              className="text-xs text-yellow-400 hover:text-yellow-300 flex items-center gap-1 font-medium"
            >
              Reconcile Hub <ChevronRight size={13} />
            </button>
          </div>

          {dashboardData?.discrepancies && dashboardData.discrepancies.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-medium pb-2">
                    <th className="pb-2">Order</th>
                    <th className="pb-2">Amount</th>
                    <th className="pb-2">State</th>
                    <th className="pb-2">UTR / Reference</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {dashboardData.discrepancies.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 font-medium text-slate-200">{p.order_number}</td>
                      <td className="py-2.5 font-mono text-slate-300">{formatINR(p.amount)}</td>
                      <td className="py-2.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                          {p.reconciliation_status}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-slate-400">{p.utr_number || 'Awaiting'}</td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => onNavigate('reconciliation')}
                          className="text-yellow-400 hover:underline font-medium"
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
            <div className="py-8 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
              <CheckCircle2 size={24} className="text-emerald-400" />
              <span>No outstanding reconciliation discrepancies. All transactions are matched.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
