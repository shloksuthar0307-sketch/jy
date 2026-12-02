export type AdminRole = 'SUPER_ADMIN' | 'PAYMENT_ADMIN' | 'FINANCE_ADMIN' | 'SUPPORT_ADMIN' | 'VIEWER' | 'ADMIN' | 'STAFF';

export interface PaymentLifecycleEvent {
  id: string;
  action: string;
  from_status: string;
  to_status: string;
  actor: string;
  notes: string;
  timestamp: string;
}

export interface PaymentTransaction {
  id: string;
  order_id: string;
  order_number: string;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  provider: 'YOUPI_UPI' | 'COD' | 'BANK_TRANSFER';
  payment_method: string;
  amount: string;
  currency: string;
  utr_number?: string;
  gateway_payment_id?: string;
  gateway_session_id?: string;
  provider_order_id?: string;
  provider_payment_id?: string;
  status: 'INITIATED' | 'PENDING_VERIFICATION' | 'OBSERVED_SUCCESS' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  settlement_state: 'UNSETTLED' | 'RECONCILED' | 'NOT_RECONCILED' | 'FAILED' | 'TAMPERING_DETECTED' | 'MANUAL_REVIEW';
  reconciliation_status: 'PENDING' | 'PENDING_BANK_RECONCILIATION' | 'RECONCILED' | 'MANUAL_REVIEW' | 'FAILED';
  settlement_reference?: string;
  webhook_verified: boolean;
  idempotency_key?: string;
  expires_at?: string;
  failure_reason?: string;
  reconciliation_notes?: string;
  reconciled_at?: string;
  created_at: string;
  updated_at: string;
  lifecycle_events?: PaymentLifecycleEvent[];
}

export interface OrderItemDetail {
  id: string;
  product_title: string;
  sku: string;
  quantity: number;
  unit_price: string;
  total_price: string;
}

export interface OrderDetail {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal: string;
  tax_amount: string;
  shipping_amount: string;
  total_amount: string;
  shipping_address: any;
  billing_address: any;
  items: OrderItemDetail[];
  created_at: string;
}

export interface WebhookDeliveryItem {
  id: string;
  delivery_id: string;
  event: string;
  payment_id: string;
  order_id: string;
  signature_verified: boolean;
  processed: boolean;
  retry_count: number;
  error_message: string;
  payload: any;
  received_at: string;
}

export interface RefundRecordItem {
  id: string;
  payment_id: string;
  order_id: string;
  order_number: string;
  customer_email: string;
  amount: string;
  reason: string;
  status: 'REQUESTED' | 'UNDER_REVIEW' | 'APPROVED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REJECTED';
  refund_reference?: string;
  requested_by_email?: string;
  approved_by_email?: string;
  review_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentTransactionDetail extends PaymentTransaction {
  order_details: OrderDetail;
  webhook_deliveries: WebhookDeliveryItem[];
  refunds: RefundRecordItem[];
  raw_response?: any;
}

export interface PaymentStats {
  total_transactions: number;
  total_payment_attempts: number;
  successful_reconciled_payments: number;
  failed_payments: number;
  pending_payments: number;
  pending_reconciliation: number;
  total_reconciled_amount: string;
  todays_revenue: string;
  average_transaction_value: string;
  refund_amount: string;
  cod_orders: number;
  cod_amount: string;
  payment_success_rate: number;
}

export interface DashboardResponse {
  stats: PaymentStats;
  recent_transactions: PaymentTransaction[];
  recent_webhooks: WebhookDeliveryItem[];
  discrepancies: PaymentTransaction[];
  timestamp: string;
}

export interface DailySeriesItem {
  date: string;
  volume: number;
  success: number;
  failed: number;
  revenue: number;
}

export interface MethodDistributionItem {
  provider: string;
  count: number;
  volume: number;
}

export interface AnalyticsResponse {
  daily_series: DailySeriesItem[];
  method_distribution: MethodDistributionItem[];
  weekly_revenue: { week: string; label: string; revenue: number }[];
  monthly_revenue: { month: string; revenue: number }[];
}

export interface GatewayAccountConfigItem {
  id: string;
  account_identifier: string;
  account_name: string;
  bank_name: string;
  provider_type: string;
  is_active: boolean;
  is_primary: boolean;
  qr_data_string: string;
  last_tested_at?: string;
  connectivity_status: string;
  metadata?: any;
  created_at: string;
  updated_at: string;
}

export interface CustomerPaymentItem {
  customer_id: string;
  customer_name: string;
  email: string;
  phone: string;
  total_transactions: number;
  total_reconciled_payments: number;
  failed_payments: number;
  total_reconciled_spending: string;
  last_payment_date: string | null;
}

export interface AuditLogItem {
  id: string;
  admin_id: string;
  admin_email: string;
  admin_role: string;
  action: string;
  target_resource_type: string;
  target_resource_id: string;
  previous_state: any;
  new_state: any;
  ip_address: string;
  reason: string;
  timestamp: string;
}

export interface ServiceHealthMetric {
  status: 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  latency_ms?: number;
  error?: string;
  endpoint?: string;
  engine?: string;
  version?: string;
  uptime_indicator?: string;
  pending_deliveries?: number;
}

export interface SystemHealthData {
  overall_status: 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  timestamp: string;
  services: {
    django_backend: ServiceHealthMetric;
    database: ServiceHealthMetric;
    youpi_payment_api: ServiceHealthMetric;
    youpi_checkout_portal: ServiceHealthMetric;
    webhook_pipeline: ServiceHealthMetric;
  };
}

export interface SystemSettingsData {
  general: {
    gateway_name: string;
    default_currency: string;
    payment_expiration_minutes: number;
    selling_mode: string;
  };
  api_configuration: {
    base_url: string;
    checkout_url: string;
    merchant_id: string;
    masked_merchant_key: string;
    masked_webhook_secret: string;
    webhook_endpoint: string;
    timeout_seconds: number;
  };
  security: {
    signature_verification_enforced: boolean;
    replay_protection_window_seconds: number;
    amount_tamper_defense_active: boolean;
    session_strict_decimal_math: boolean;
  };
  notifications: {
    notify_on_reconciliation: boolean;
    notify_on_tamper_attempt: boolean;
    notify_on_gateway_downtime: boolean;
  };
  database: {
    engine: string;
    name?: string;
  };
}

export interface AdminUserItem {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  is_staff: boolean;
  is_verified: boolean;
  created_at: string;
  last_login?: string;
}
