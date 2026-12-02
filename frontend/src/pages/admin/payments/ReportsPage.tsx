import React, { useEffect, useState } from 'react';
import { paymentAdminApi, downloadCsvExport } from '../../../services/paymentAdminApi';
import {
  FileBarChart,
  Download,
  Printer,
  Calendar,
  Layers,
  IndianRupee,
  RefreshCw,
  Filter
} from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const [reportType, setReportType] = useState('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const REPORT_TYPES = [
    { id: 'daily', label: 'Daily Payment Report' },
    { id: 'weekly', label: 'Weekly Payment Report' },
    { id: 'monthly', label: 'Monthly Payment Report' },
    { id: 'failed', label: 'Failed Payment Report' },
    { id: 'reconciliation', label: 'Reconciliation Discrepancy Report' },
    { id: 'refund', label: 'Refund & Settlement Report' },
    { id: 'cod', label: 'Cash on Delivery (COD) Report' },
  ];

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getReports({
        type: reportType,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setReportData(res.data);
    } catch (err) {
      console.error('Failed to load report data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [reportType]);

  const handleExportCSV = async () => {
    try {
      await downloadCsvExport(
        '/admin/payments/reports/',
        {
          type: reportType,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        },
        `${reportType}_report.csv`
      );
    } catch (err) {
      console.error('Failed to export report CSV:', err);
      alert('Failed to export report CSV.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(val) || 0);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Financial Reports & Statements</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Database-backed financial reporting with segregated revenue streams and settlement accounting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
          >
            <Printer size={14} />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Filter and Type Bar */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Report:</span>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Date Range:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-slate-300 px-2 py-1 rounded"
            />
            <span className="text-slate-500">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-slate-300 px-2 py-1 rounded"
            />
          </div>
        </div>

        <button
          onClick={fetchReport}
          className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
        >
          Generate Report
        </button>
      </div>

      {/* Printable Report Document */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6 print:bg-white print:text-black print:border-none print:p-0">
        {/* Printable Header */}
        <div className="border-b border-slate-800 pb-4 flex items-start justify-between">
          <div>
            <div className="text-lg font-bold text-white print:text-black">JYOTI ENGINEERING WORKS</div>
            <div className="text-xs text-slate-400 print:text-gray-600">
              Ahmedabad, Gujarat, India • GSTIN: 24AAACJ9901Q1Z4
            </div>
            <div className="text-xs font-semibold text-emerald-400 print:text-emerald-700 mt-1 uppercase tracking-wider">
              {REPORT_TYPES.find((r) => r.id === reportType)?.label}
            </div>
          </div>

          <div className="text-right text-xs text-slate-400 print:text-gray-600">
            <div>Generated: {new Date().toLocaleString('en-IN')}</div>
            <div>Environment: Production Ledger</div>
          </div>
        </div>

        {/* Separated Revenue Streams KPI Summary */}
        {reportData?.summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 print:border-gray-300">
              <div className="text-[10px] text-slate-400 print:text-gray-600 uppercase">Settled UPI Revenue</div>
              <div className="text-lg font-bold text-emerald-400 print:text-black mt-1 font-mono">
                {formatINR(reportData.summary.reconciled_volume)}
              </div>
              <div className="text-[10px] text-slate-500 print:text-gray-500">
                {reportData.summary.reconciled_count} reconciled txs
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 print:border-gray-300">
              <div className="text-[10px] text-slate-400 print:text-gray-600 uppercase">Total Transactions</div>
              <div className="text-lg font-bold text-white print:text-black mt-1 font-mono">
                {reportData.summary.total_transactions}
              </div>
              <div className="text-[10px] text-slate-500 print:text-gray-500">Recorded in period</div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 print:border-gray-300">
              <div className="text-[10px] text-slate-400 print:text-gray-600 uppercase">Cash on Delivery Orders</div>
              <div className="text-lg font-bold text-blue-400 print:text-black mt-1 font-mono">
                {reportData.summary.cod_count}
              </div>
              <div className="text-[10px] text-slate-500 print:text-gray-500">Isolated COD pipeline</div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 print:border-gray-300">
              <div className="text-[10px] text-slate-400 print:text-gray-600 uppercase">Failed Attempts</div>
              <div className="text-lg font-bold text-rose-400 print:text-black mt-1 font-mono">
                {reportData.summary.failed_count}
              </div>
              <div className="text-[10px] text-slate-500 print:text-gray-500">Rejected / Expired</div>
            </div>
          </div>
        )}

        {/* Records Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 print:bg-gray-100 text-slate-400 print:text-gray-700 font-semibold uppercase text-[10px]">
                <th className="py-2.5 px-3">Order Number</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Method</th>
                <th className="py-2.5 px-3">Amount</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Reconciliation</th>
                <th className="py-2.5 px-3">UTR / Ref</th>
                <th className="py-2.5 px-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 print:divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Compiling report records...
                  </td>
                </tr>
              ) : !reportData?.records?.length ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No transactions recorded for the chosen criteria.
                  </td>
                </tr>
              ) : (
                reportData.records.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-800/20">
                    <td className="py-2 px-3 font-medium text-slate-200 print:text-black">{r.order_number}</td>
                    <td className="py-2 px-3 text-slate-300 print:text-gray-800">{r.customer_email}</td>
                    <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">{r.provider || 'UPI'}</td>
                    <td className="py-2 px-3 font-mono font-bold text-slate-100 print:text-black">
                      {formatINR(r.amount)}
                    </td>
                    <td className="py-2 px-3">
                      <span className="font-mono text-[10px] text-slate-300 print:text-black">{r.status}</span>
                    </td>
                    <td className="py-2 px-3 font-mono text-[10px] text-slate-400 print:text-gray-700">
                      {r.reconciliation_status}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-400 print:text-gray-700">
                      {r.utr_number || r.refund_reference || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-400 print:text-gray-700 text-[11px] whitespace-nowrap">
                      {new Date(r.created_at).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
