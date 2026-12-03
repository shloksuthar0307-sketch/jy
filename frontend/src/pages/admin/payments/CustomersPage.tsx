import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { CustomerPaymentItem, PaymentTransaction } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton, luxuryInputClassName } from '../../../components/cult';
import { Search, X } from 'lucide-react';

interface CustomersPageProps {
  onSelectTransaction?: (txId: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = () => {
  const [customers, setCustomers] = useState<CustomerPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerDetail, setCustomerDetail] = useState<{
    customer: any;
    transactions: PaymentTransaction[];
    orders_count: number;
  } | null>(null);
  const [, setLoadingDetail] = useState(false);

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
    } catch {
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
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
          Customer Payment Management
        </h1>
        <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
          View customer payment histories, reconciled lifetime spending, and transaction reliability.
        </p>
      </div>

      <TextureCard className="p-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-3 max-w-md">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D]" />
            <input
              type="text"
              placeholder="Search by customer name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${luxuryInputClassName} pl-10`}
            />
          </div>
          <LuxuryButton type="submit" variant="primary" size="sm">
            Search
          </LuxuryButton>
        </form>
      </TextureCard>

      <TextureCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium tracking-[0.15em] uppercase text-[10px]">
                <th className="py-3.5 px-4">Customer Name / ID</th>
                <th className="py-3.5 px-4">Email Address</th>
                <th className="py-3.5 px-4">Transactions</th>
                <th className="py-3.5 px-4">Reconciled Payments</th>
                <th className="py-3.5 px-4">Failed Attempts</th>
                <th className="py-3.5 px-4">Total Reconciled Spending</th>
                <th className="py-3.5 px-4">Last Payment Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#B9AD9D]">
                    Loading customer directories...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#B9AD9D]">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.customer_id}
                    onClick={() => handleSelectCustomer(c.customer_id)}
                    className="hover:bg-[#11100E]/50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F8F4EE]">{c.customer_name}</div>
                      <div className="text-[10px] font-mono text-[#B9AD9D]/70 truncate max-w-[120px]">
                        {c.customer_id}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] font-mono text-[11px]">{c.email}</td>

                    <td className="py-3 px-4 font-mono font-medium text-[#F8F4EE]">
                      {c.total_transactions}
                    </td>

                    <td className="py-3 px-4 font-mono text-[#DCC7A1] font-medium">
                      {c.total_reconciled_payments}
                    </td>

                    <td className="py-3 px-4 font-mono text-[#E7D5B5]">{c.failed_payments}</td>

                    <td className="py-3 px-4 font-mono font-medium text-[#F8F4EE]">
                      {formatINR(c.total_reconciled_spending)}
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] text-[11px] whitespace-nowrap">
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
                        className="px-2.5 py-1 rounded-sm bg-[#11100E] border border-[#3B3027] hover:border-[#DCC7A1] text-[#F8F4EE] text-xs font-medium"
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
      </TextureCard>

      {selectedCustomerId && customerDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-[#11100E]/80 backdrop-blur-sm p-0 sm:p-4">
          <TextureCard className="w-full sm:max-w-xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-[#3B3027] bg-[#11100E] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-lg text-[#F8F4EE]">{customerDetail.customer.name}</h3>
                <div className="text-[11px] font-mono text-[#DCC7A1]">{customerDetail.customer.email}</div>
              </div>
              <button onClick={() => setSelectedCustomerId(null)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="flex items-center justify-between p-3.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#B9AD9D]">
                <span>Total Orders Placed: <strong className="text-[#F8F4EE]">{customerDetail.orders_count}</strong></span>
                <span>Recorded Transactions: <strong className="text-[#DCC7A1]">{customerDetail.transactions.length}</strong></span>
              </div>

              <div className="space-y-2.5">
                <h4 className="font-medium text-[#DCC7A1] uppercase tracking-wider text-[11px]">
                  Customer Transactions
                </h4>
                {customerDetail.transactions.map((tx) => (
                  <div key={tx.id} className="p-3.5 rounded-sm bg-[#11100E] border border-[#3B3027] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#F8F4EE]">{tx.order_number}</span>
                      <span className="font-mono font-medium text-[#DCC7A1]">{formatINR(tx.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#B9AD9D]">
                      <span>{tx.provider}</span>
                      <span className="font-mono text-[#DCC7A1]">
                        {tx.status} [{tx.settlement_state}]
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-[#3B3027] bg-[#11100E] flex items-center justify-end">
              <LuxuryButton variant="subtle" size="sm" onClick={() => setSelectedCustomerId(null)}>
                Close
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
