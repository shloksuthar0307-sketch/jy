import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { AuditLogItem } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton, luxuryInputClassName } from '../../../components/cult';
import { ShieldAlert, Search, X, ChevronLeft, ChevronRight } from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [actionSearch, setActionSearch] = useState('');
  const [targetType, setTargetType] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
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
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
          Administrative Audit Logs
        </h1>
        <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
          Append-only cryptographic security ledger tracking administrative decisions, role modifications, and manual reconciliations.
        </p>
      </div>

      <TextureCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D]" />
          <input
            type="text"
            placeholder="Search by action, reason, or admin email..."
            value={actionSearch}
            onChange={(e) => setActionSearch(e.target.value)}
            className={`${luxuryInputClassName} pl-10`}
          />
        </form>

        <div className="flex items-center gap-3">
          <select
            value={targetType}
            onChange={(e) => {
              setTargetType(e.target.value);
              setPage(1);
            }}
            className={`${luxuryInputClassName} w-auto min-w-[175px]`}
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
            className="px-2.5 py-1.5 text-[#B9AD9D] hover:text-[#F8F4EE]"
          >
            Reset
          </button>
        </div>
      </TextureCard>

      <TextureCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium tracking-[0.15em] uppercase text-[10px]">
                <th className="py-3.5 px-4">Action Performed</th>
                <th className="py-3.5 px-4">Admin Email / Role</th>
                <th className="py-3.5 px-4">Target Resource</th>
                <th className="py-3.5 px-4">Reason / Notes</th>
                <th className="py-3.5 px-4">Client IP</th>
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4 text-right">State Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#B9AD9D]">
                    Loading append-only audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#B9AD9D]">
                    No administrative actions recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono font-medium text-[#F8F4EE] text-[11px]">{log.action}</span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F8F4EE]">{log.admin_email}</div>
                      <div className="text-[10px] font-mono text-[#DCC7A1] uppercase">{log.admin_role}</div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#B9AD9D]">
                        {log.target_resource_type}: {log.target_resource_id.slice(0, 12)}...
                      </span>
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] max-w-[200px] truncate" title={log.reason}>
                      {log.reason || '—'}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-[#B9AD9D]">
                      {log.ip_address || '127.0.0.1'}
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] text-[11px] whitespace-nowrap">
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
                        className="px-2.5 py-1 rounded-sm bg-[#11100E] border border-[#3B3027] hover:border-[#DCC7A1] text-[#F8F4EE] text-xs font-medium"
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

        <div className="p-4 border-t border-[#3B3027] bg-[#11100E]/60 flex items-center justify-between text-xs text-[#B9AD9D]">
          <div>
            Showing <span className="text-[#F8F4EE] font-medium">{logs.length}</span> of{' '}
            <span className="text-[#F8F4EE] font-medium">{totalCount}</span> audit records
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] hover:border-[#DCC7A1] disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-2">
              Page {page} of {totalPages || 1}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] hover:border-[#DCC7A1] disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </TextureCard>

      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-[#DCC7A1]" />
                <h3 className="font-serif text-lg text-[#F8F4EE]">
                  Audit State Diff: {selectedLog.action}
                </h3>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 text-[#F8F4EE]">
                <div>
                  <span className="text-[#B9AD9D]">Admin:</span> {selectedLog.admin_email} (
                  {selectedLog.admin_role})
                </div>
                <div>
                  <span className="text-[#B9AD9D]">Target:</span> {selectedLog.target_resource_type}:
                  {selectedLog.target_resource_id}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-[#B9AD9D] font-medium mb-1">Previous State:</div>
                  <pre className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#B9AD9D] text-[11px] overflow-x-auto h-40 font-mono">
                    {JSON.stringify(selectedLog.previous_state, null, 2)}
                  </pre>
                </div>

                <div>
                  <div className="text-[#DCC7A1] font-medium mb-1">New State:</div>
                  <pre className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#DCC7A1] text-[11px] overflow-x-auto h-40 font-mono">
                    {JSON.stringify(selectedLog.new_state, null, 2)}
                  </pre>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#B9AD9D] text-[11px]">
              <span className="text-[#F8F4EE] font-medium">Audit Reason:</span>{' '}
              {selectedLog.reason || 'None provided'}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#3B3027]">
              <LuxuryButton variant="subtle" size="sm" onClick={() => setSelectedLog(null)}>
                Close
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
