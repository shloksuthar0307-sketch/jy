import { api } from './api';
import {
  DashboardResponse,
  AnalyticsResponse,
  PaymentTransaction,
  PaymentTransactionDetail,
  WebhookDeliveryItem,
  RefundRecordItem,
  GatewayAccountConfigItem,
  CustomerPaymentItem,
  AuditLogItem,
  SystemHealthData,
  SystemSettingsData,
  AdminUserItem,
} from '../types/paymentAdmin';

export const paymentAdminApi = {
  // Dashboard & Analytics
  getDashboard: () => api.get<DashboardResponse>('/admin/payments/dashboard/'),
  getAnalytics: (range?: string) => api.get<AnalyticsResponse>('/admin/payments/analytics/', { params: { range } }),

  // Transactions
  getTransactions: (params?: {
    search?: string;
    provider?: string;
    status?: string;
    settlement_status?: string;
    reconciliation_status?: string;
    date_from?: string;
    date_to?: string;
    sort_by?: string;
    page?: number;
    page_size?: number;
    export?: string;
  }) => api.get<{ count: number; page: number; page_size: number; total_pages: number; results: PaymentTransaction[] }>('/admin/payments/transactions/', { params }),

  getTransactionDetail: (id: string) => api.get<PaymentTransactionDetail>(`/admin/payments/transactions/${id}/`),

  // Webhooks
  getWebhooks: (params?: {
    event?: string;
    signature_verified?: boolean;
    processed?: boolean;
    search?: string;
    page?: number;
    page_size?: number;
  }) => api.get<{ metrics: any; count: number; page: number; page_size: number; total_pages: number; results: WebhookDeliveryItem[] }>('/admin/payments/webhooks/', { params }),

  retryWebhook: (id: string, reason?: string) => api.post(`/admin/payments/webhooks/${id}/retry/`, { reason }),

  // Reconciliation
  getReconciliation: (tab?: string) => api.get<{ summary: any; items: PaymentTransaction[] }>('/admin/payments/reconciliation/', { params: { tab } }),

  reconcilePayment: (id: string, data: { status: 'RECONCILED' | 'MANUAL_REVIEW' | 'FAILED'; settlement_reference?: string; notes?: string; confirm_password?: string }) =>
    api.post(`/admin/payments/reconciliation/${id}/reconcile/`, data),

  // Customers
  getCustomers: (search?: string) => api.get<{ results: CustomerPaymentItem[]; count: number }>('/admin/payments/customers/', { params: { search } }),

  getCustomerDetail: (id: string) => api.get<{ customer: any; transactions: PaymentTransaction[]; orders_count: number }>(`/admin/payments/customers/${id}/`),

  // Refunds
  getRefunds: (params?: { status?: string; search?: string }) =>
    api.get<{ count: number; results: RefundRecordItem[] }>('/admin/payments/refunds/', { params }),

  createRefund: (data: { payment_id: string; amount: string | number; reason: string }) =>
    api.post<RefundRecordItem>('/admin/payments/refunds/', data),

  actionRefund: (refundId: string, data: { action: 'APPROVE' | 'REJECT' | 'PROCESS' | 'COMPLETE'; refund_reference?: string; review_notes?: string; confirm_password?: string }) =>
    api.post<RefundRecordItem>(`/admin/payments/refunds/${refundId}/action/`, data),

  // UPI QR Management
  getUpiAccounts: () => api.get<{ accounts: GatewayAccountConfigItem[]; gateway_base_url: string; checkout_portal_url: string }>('/admin/payments/upi-qr/'),

  createUpiAccount: (data: { account_identifier: string; account_name: string; bank_name?: string; is_primary?: boolean; confirm_password?: string }) =>
    api.post<GatewayAccountConfigItem>('/admin/payments/upi-qr/', data),

  toggleUpiAccount: (id: string, data: { is_active?: boolean; is_primary?: boolean }) =>
    api.patch<GatewayAccountConfigItem>(`/admin/payments/upi-qr/${id}/`, data),

  testUpiConnectivity: (id?: string) =>
    api.post<{ status: string; gateway_health: any; message: string }>(id ? `/admin/payments/upi-qr/${id}/test-connectivity/` : '/admin/payments/upi-qr/test-connectivity/'),

  // Reports
  getReports: (params: { type: string; date_from?: string; date_to?: string; export?: string }) =>
    api.get('/admin/payments/reports/', { params }),

  // Audit Logs
  getAuditLogs: (params?: { action?: string; target_type?: string; admin_email?: string; date_from?: string; page?: number; page_size?: number }) =>
    api.get<{ count: number; page: number; page_size: number; results: AuditLogItem[] }>('/admin/payments/audit-logs/', { params }),

  // System Health & Settings
  getSystemHealth: () => api.get<SystemHealthData>('/admin/payments/system-health/'),

  getSettings: () => api.get<SystemSettingsData>('/admin/payments/settings/'),

  updateSettings: (data: { general?: any; notifications?: any; reason?: string }) =>
    api.patch('/admin/payments/settings/', data),

  // Admin Users (RBAC)
  getAdminUsers: () => api.get<{ results: AdminUserItem[] }>('/admin/payments/users/'),

  updateAdminRole: (id: string, role: string, reason?: string, confirmPassword?: string) =>
    api.patch<AdminUserItem>(`/admin/payments/users/${id}/`, {
      role,
      reason,
      ...(confirmPassword !== undefined ? { confirm_password: confirmPassword } : {}),
    }),
};

export const downloadCsvExport = async (
  path: string,
  params: Record<string, string | undefined>,
  fallbackFilename: string
) => {
  const cleanParams: Record<string, string> = { export: 'csv' };
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') {
      cleanParams[k] = v;
    }
  });
  const res = await api.get(path, {
    params: cleanParams,
    responseType: 'blob',
  });
  const disposition = res.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;
  const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
