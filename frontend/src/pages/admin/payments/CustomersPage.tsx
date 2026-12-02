import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { CustomerPaymentItem, PaymentTransaction } from '../../../types/paymentAdmin';
import {
  Users,
  Search,
  IndianRupee,
  Layers,
  ChevronRight,
  X,
  CreditCard,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Clock
} from 'lucide-react';

interface CustomersPageProps {
  onSelectTransaction?: (txId: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  onSelectTransaction,
}) => {
  const [customers, setCustomers] = useState<CustomerPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerDetail, setCustomerDetail] = useState<{
    customer: any;
    transactions: PaymentTransaction[];
    orders_count: number;
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getCustomers(search);
      setCustomers(res.data.results);
    } catch (err) {
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCustomers();
  };

  const handleSelectCustomer = async (id: string) => {
    setSelectedCustomerId(id);
    setLoadingDetail(true);
    try {
      const res = await paymentAdminApi.getCustomerDetail(id);
      setCustomerDetail(res.data);
    } catch (err) {
      alert('Failed to load customer details.');
    } finally {
      setLoadingDetail(false);
    }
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
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Customer Payment Management</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          View customer payment histories, reconciled lifetime spending, and transaction reliability.
        </p>
      </div>

      {/* Search Bar */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
        <form onSubmit={handleSearchSubmit} className="flex gap-3 max-w-md">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by customer name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
          >
            Search
          </button>
        </form>
      </div>

      {/* Customers Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Customer Name / ID</th>
                <th className="py-3 px-4">Email Address</th>
                <th className="py-3 px-4">Transactions</th>
                <th className="py-3 px-4">Reconciled Payments</th>
                <th className="py-3 px-4">Failed Attempts</th>
                <th className="py-3 px-4">Total Reconciled Spending</th>
                <th className="py-3 px-4">Last Payment Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading customer directories...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.customer_id}
                    onClick={() => handleSelectCustomer(c.customer_id)}
                    className="hover:bg-slate-800/30 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-200">{c.customer_name}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate max-w-[120px]">{c.customer_id}</div>
                    </td>

                    <td className="py-3 px-4 text-slate-300 font-mono text-[11px]">
                      {c.email}
                    </td>

                    <td className="py-3 px-4 font-mono font-medium text-slate-200">
                      {c.total_transactions}
                    </td>

                    <td className="py-3 px-4 font-mono text-emerald-400 font-semibold">
                      {c.total_reconciled_payments}
                    </td>

                    <td className="py-3 px-4 font-mono text-rose-400">
                      {c.failed_payments}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-white">
                      {formatINR(c.total_reconciled_spending)}
                    </td>

                    <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                      {c.last_payment_date
                        ? new Date(c.last_payment_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectCustomer(c.customer_id);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                      >
                        History
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Drawer */}
      {selectedCustomerId && customerDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-xl h-full sm:h-auto sm:max-h-[90vh] bg-slate-900 border border-slate-800 rounded-none sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">{customerDetail.customer.name}</h3>
                <div className="text-[11px] font-mono text-slate-400">{customerDetail.customer.email}</div>
              </div>
              <button onClick={() => setSelectedCustomerId(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
                <span>Total Orders Placed: {customerDetail.orders_count}</span>
                <span>Recorded Transactions: {customerDetail.transactions.length}</span>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-slate-200">Customer Transactions</h4>
                {customerDetail.transactions.map((tx) => (
                  <div key={tx.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{tx.order_number}</span>
                      <span className="font-mono font-bold text-slate-200">{formatINR(tx.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{tx.provider}</span>
                      <span className="font-mono text-emerald-400">{tx.status} [{tx.settlement_state}]</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-end">
              <button
                onClick={() => setSelectedCustomerId(null)}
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
