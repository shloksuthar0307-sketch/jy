import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { AuditLogItem } from '../../../types/paymentAdmin';
import {
  ShieldAlert,
  Search,
  Filter,
  Eye,
  Clock,
  User,
  Activity,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [actionSearch, setActionSearch] = useState('');
  const [targetType, setTargetType] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  // Selected Log for JSON state diff
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getAuditLogs({
        action: actionSearch || undefined,
        target_type: targetType || undefined,
        admin_email: adminEmail || undefined,
        page,
        page_size: pageSize,
      });
      setLogs(res.data.results);
      setTotalCount(res.data.count);
      setTotalPages(Math.ceil((res.data.count || 0) / pageSize) || 1);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, pageSize, targetType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLogs();
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Administrative Audit Logs</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Append-only cryptographic security ledger tracking administrative decisions, role modifications, and manual reconciliations.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by action, reason, or admin email..."
            value={actionSearch}
            onChange={(e) => setActionSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-3">
          <select
            value={targetType}
            onChange={(e) => {
              setTargetType(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-none"
          >
            <option value="">All Resource Types</option>
            <option value="PAYMENT">Payment</option>
            <option value="REFUND">Refund</option>
            <option value="WEBHOOK">Webhook</option>
            <option value="GATEWAY_CONFIG">Gateway Config</option>
            <option value="USER">User Role</option>
          </select>

          <button
            onClick={() => {
              setActionSearch('');
              setTargetType('');
              setAdminEmail('');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-slate-400 hover:text-white"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Action Performed</th>
                <th className="py-3 px-4">Admin Email / Role</th>
                <th className="py-3 px-4">Target Resource</th>
                <th className="py-3 px-4">Reason / Notes</th>
                <th className="py-3 px-4">Client IP</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">State Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading append-only audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No administrative actions recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-slate-200 text-[11px]">
                        {log.action}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-300">{log.admin_email}</div>
                      <div className="text-[10px] font-mono text-emerald-400 uppercase">{log.admin_role}</div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {log.target_resource_type}: {log.target_resource_id.slice(0, 12)}...
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-400 max-w-[200px] truncate" title={log.reason}>
                      {log.reason || '—'}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {log.ip_address || '127.0.0.1'}
                    </td>

                    <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                      >
                        Inspect Diff
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
          <div>
            Showing <span className="text-slate-200 font-semibold">{logs.length}</span> of{' '}
            <span className="text-slate-200 font-semibold">{totalCount}</span> audit records
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-2">Page {page} of {totalPages || 1}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* State Diff Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  Audit State Diff: {selectedLog.action}
                </h3>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 text-slate-300">
                <div>
                  <span className="text-slate-500">Admin:</span> {selectedLog.admin_email} ({selectedLog.admin_role})
                </div>
                <div>
                  <span className="text-slate-500">Target:</span> {selectedLog.target_resource_type}:{selectedLog.target_resource_id}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-slate-400 font-semibold mb-1">Previous State:</div>
                  <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 text-[11px] overflow-x-auto h-40 font-mono">
                    {JSON.stringify(selectedLog.previous_state, null, 2)}
                  </pre>
                </div>

                <div>
                  <div className="text-emerald-400 font-semibold mb-1">New State:</div>
                  <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 text-[11px] overflow-x-auto h-40 font-mono">
                    {JSON.stringify(selectedLog.new_state, null, 2)}
                  </pre>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 text-[11px]">
              <span className="text-slate-200 font-medium">Audit Reason:</span> {selectedLog.reason || 'None provided'}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

