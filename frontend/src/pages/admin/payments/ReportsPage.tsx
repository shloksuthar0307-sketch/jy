import React, { useEffect, useState } from 'react';
import { paymentAdminApi, downloadCsvExport } from '../../../services/paymentAdminApi';
import { TextureCard, LuxuryButton, luxuryInputClassName } from '../../../components/cult';
import { Download, Printer } from 'lucide-react';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
            Financial Reports &amp; Statements
          </h1>
          <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
            Database-backed financial reporting with segregated revenue streams and settlement accounting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <LuxuryButton variant="subtle" size="sm" onClick={handleExportCSV}>
            <Download size={14} />
            <span>Export CSV</span>
          </LuxuryButton>

          <LuxuryButton variant="primary" size="sm" onClick={handlePrint}>
            <Printer size={14} />
            <span>Print Report</span>
          </LuxuryButton>
        </div>
      </div>

      <TextureCard className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[#B9AD9D] font-medium">Report:</span>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className={`${luxuryInputClassName} w-auto`}
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[#B9AD9D] font-medium">Date Range:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] px-2.5 py-1.5 rounded-sm"
            />
            <span className="text-[#B9AD9D]">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] px-2.5 py-1.5 rounded-sm"
            />
          </div>
        </div>

        <LuxuryButton variant="primary" size="sm" onClick={fetchReport}>
          Generate Report
        </LuxuryButton>
      </TextureCard>

      <TextureCard className="p-6 space-y-6">
        <div className="border-b border-[#3B3027] pb-4 flex items-start justify-between">
          <div>
            <div className="font-serif text-xl text-[#F8F4EE]">JYOTIMIRRORS // JYOTI ENGINEERING</div>
            <div className="text-xs text-[#B9AD9D]">
              Ahmedabad, Gujarat, India • GSTIN: 24AAACJ9901Q1Z4
            </div>
            <div className="text-xs font-medium text-[#DCC7A1] mt-1.5 uppercase tracking-[0.18em]">
              {REPORT_TYPES.find((r) => r.id === reportType)?.label}
            </div>
          </div>

          <div className="text-right text-xs text-[#B9AD9D]">
            <div>Generated: {new Date().toLocaleString('en-IN')}</div>
            <div>Environment: Production Ledger</div>
          </div>
        </div>

        {reportData?.summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-sm bg-[#11100E] border border-[#3B3027]">
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Settled UPI Revenue</div>
              <div className="text-xl font-serif text-[#DCC7A1] mt-1">
                {formatINR(reportData.summary.reconciled_volume)}
              </div>
              <div className="text-[10px] text-[#B9AD9D]">
                {reportData.summary.reconciled_count} reconciled txs
              </div>
            </div>

            <div className="p-4 rounded-sm bg-[#11100E] border border-[#3B3027]">
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Total Transactions</div>
              <div className="text-xl font-serif text-[#F8F4EE] mt-1">
                {reportData.summary.total_transactions}
              </div>
              <div className="text-[10px] text-[#B9AD9D]">Recorded in period</div>
            </div>

            <div className="p-4 rounded-sm bg-[#11100E] border border-[#3B3027]">
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Cash on Delivery Orders</div>
              <div className="text-xl font-serif text-[#F8F4EE] mt-1">
                {reportData.summary.cod_count}
              </div>
              <div className="text-[10px] text-[#B9AD9D]">Isolated COD pipeline</div>
            </div>

            <div className="p-4 rounded-sm bg-[#11100E] border border-[#3B3027]">
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">Failed Attempts</div>
              <div className="text-xl font-serif text-[#E7D5B5] mt-1">
                {reportData.summary.failed_count}
              </div>
              <div className="text-[10px] text-[#B9AD9D]">Rejected / Expired</div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium uppercase text-[10px] tracking-[0.15em]">
                <th className="py-3 px-3">Order Number</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Method</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Reconciliation</th>
                <th className="py-3 px-3">UTR / Ref</th>
                <th className="py-3 px-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#B9AD9D]">
                    Compiling report records...
                  </td>
                </tr>
              ) : !reportData?.records?.length ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#B9AD9D]">
                    No transactions recorded for the chosen criteria.
                  </td>
                </tr>
              ) : (
                reportData.records.map((r: any) => (
                  <tr key={r.id} className="hover:bg-[#11100E]/50">
                    <td className="py-2.5 px-3 font-medium text-[#F8F4EE]">{r.order_number}</td>
                    <td className="py-2.5 px-3 text-[#B9AD9D]">{r.customer_email}</td>
                    <td className="py-2.5 px-3 text-[#B9AD9D] font-mono text-[11px]">
                      {r.provider || 'UPI'}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-medium text-[#DCC7A1]">
                      {formatINR(r.amount)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-[#F8F4EE]">{r.status}</td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-[#B9AD9D]">
                      {r.reconciliation_status}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#B9AD9D]">
                      {r.utr_number || r.refund_reference || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-[#B9AD9D] text-[11px] whitespace-nowrap">
                      {new Date(r.created_at).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </TextureCard>
    </div>
  );
};
