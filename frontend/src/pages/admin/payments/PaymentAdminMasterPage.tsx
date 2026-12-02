import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PaymentAdminLayout } from './PaymentAdminLayout';
import { PaymentDashboardOverview } from './PaymentDashboardOverview';
import { TransactionsPage } from './TransactionsPage';
import { PaymentsLifecyclePage } from './PaymentsLifecyclePage';
import { UpiQrPage } from './UpiQrPage';
import { WebhooksPage } from './WebhooksPage';
import { ReconciliationPage } from './ReconciliationPage';
import { CustomersPage } from './CustomersPage';
import { RefundsPage } from './RefundsPage';
import { ReportsPage } from './ReportsPage';
import { AuditLogsPage } from './AuditLogsPage';
import { SystemHealthPage } from './SystemHealthPage';
import { AdminUsersPage } from './AdminUsersPage';
import { SettingsPage } from './SettingsPage';

export const PaymentAdminMasterPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';
  const initialTxId = searchParams.get('txId') || null;

  const [activeSection, setActiveSection] = useState<string>(currentTab);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(initialTxId);

  useEffect(() => {
    const tab = searchParams.get('tab') || 'overview';
    setActiveSection(tab);
    const tx = searchParams.get('txId');
    if (tx) {
      setSelectedTxId(tx);
    }
  }, [searchParams]);

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    const newParams: Record<string, string> = { tab: sectionId };
    setSearchParams(newParams);
  };

  const handleSelectTransaction = (txId: string) => {
    setSelectedTxId(txId);
    setActiveSection('transactions');
    setSearchParams({ tab: 'transactions', txId });
  };

  const renderActiveModule = () => {
    switch (activeSection) {
      case 'overview':
        return (
          <PaymentDashboardOverview
            onNavigate={handleNavigate}
            onSelectTransaction={handleSelectTransaction}
          />
        );

      case 'transactions':
        return (
          <TransactionsPage
            initialTransactionId={selectedTxId}
            onClearInitialId={() => {
              setSelectedTxId(null);
              setSearchParams({ tab: 'transactions' });
            }}
          />
        );

      case 'payments':
        return <PaymentsLifecyclePage />;

      case 'upi-qr':
        return <UpiQrPage />;

      case 'webhooks':
        return <WebhooksPage />;

      case 'reconciliation':
        return <ReconciliationPage />;

      case 'customers':
        return (
          <CustomersPage
            onSelectTransaction={handleSelectTransaction}
          />
        );

      case 'refunds':
        return <RefundsPage />;

      case 'reports':
        return <ReportsPage />;

      case 'audit-logs':
        return <AuditLogsPage />;

      case 'system-health':
        return <SystemHealthPage />;

      case 'users':
        return <AdminUsersPage />;

      case 'settings':
        return <SettingsPage />;

      default:
        return (
          <PaymentDashboardOverview
            onNavigate={handleNavigate}
            onSelectTransaction={handleSelectTransaction}
          />
        );
    }
  };

  return (
    <PaymentAdminLayout
      activeSection={activeSection}
      onNavigate={handleNavigate}
    >
      {renderActiveModule()}
    </PaymentAdminLayout>
  );
};

export default PaymentAdminMasterPage;
