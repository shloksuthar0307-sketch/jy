export type PurchaseMode = 'buy_now' | 'request_quote' | 'hybrid';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  display_order: number;
  product_count: number;
}

export interface ProductSpecification {
  id: string;
  key: string;
  value: string;
  unit: string;
  display_order: number;
}

export interface ProductVariant {
  id: string;
  variant_name: string;
  sku: string;
  price_adjustment: number;
  stock_quantity: number;
  final_price?: number;
}

export interface ProductImage {
  id: string;
  url: string;
  alt_text: string;
  is_primary: boolean;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  sku: string;
  short_description: string;
  description: string;
  purchase_mode: PurchaseMode;
  base_price: string | number | null;
  is_customizable: boolean;
  track_inventory: boolean;
  stock_quantity: number;
  is_featured: boolean;
  category: Category;
  primary_image: string;
  images?: ProductImage[];
  specifications?: ProductSpecification[];
  variants?: ProductVariant[];
  created_at?: string;
}

export interface CartItem {
  id: string;
  product: Product;
  variant: ProductVariant | null;
  quantity: number;
  unit_price_snapshot: string | number;
  total_price: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  subtotal: number;
  tax_amount: number;
  shipping_amount: number;
  total_amount: number;
}

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: 'CUSTOMER' | 'STAFF' | 'SUPPORT_ADMIN' | 'FINANCE_ADMIN' | 'PAYMENT_ADMIN' | 'ADMIN' | 'SUPER_ADMIN' | 'VIEWER';
  is_verified: boolean;
}

export interface Address {
  id: string;
  address_type: 'SHIPPING' | 'BILLING' | 'BOTH';
  full_name: string;
  phone: string;
  street_line1: string;
  street_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
}

export interface OrderItem {
  id: string;
  title_snapshot: string;
  sku_snapshot: string;
  quantity: number;
  unit_price: string | number;
  total_price: string | number;
}

export interface Order {
  id: string;
  order_number: string;
  status: 'Pending' | 'Confirmed' | 'Processing' | 'Ready for Dispatch' | 'Shipped' | 'Out for Delivery' | 'Delivered' | 'Cancelled' | 'Returned' | 'Refunded';
  subtotal: string | number;
  tax_amount: string | number;
  shipping_amount: string | number;
  total_amount: string | number;
  payment_status: string;
  shipping_address_snapshot: any;
  created_at: string;
  items: OrderItem[];
}

export interface QuotationItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: string | number;
  total_price: string | number;
}

export interface Quotation {
  id: string;
  quotation_number: string;
  admin_notes: string;
  subtotal: string | number;
  tax_amount: string | number;
  shipping_amount: string | number;
  total_amount: string | number;
  valid_until: string | null;
  created_at: string;
  items: QuotationItem[];
}

export interface QuoteRequest {
  id: string;
  quote_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  category: Category;
  dimensions_text: string;
  material_preference: string;
  finish_preference: string;
  installation_required: boolean;
  project_location: string;
  additional_notes: string;
  status: 'Pending' | 'Under Review' | 'Quotation Prepared' | 'Sent to Customer' | 'Accepted' | 'Rejected' | 'Converted to Order' | 'Cancelled';
  created_at: string;
  attachments?: { id: string; url: string; file_name: string }[];
  quotation?: Quotation;
}

export interface Payment {
  id: string;
  order_number: string;
  order_status: string;
  provider: 'YOUPI_UPI' | 'COD' | 'BANK_TRANSFER';
  gateway_payment_id?: string;
  amount: string | number;
  currency: string;
  status: 'INITIATED' | 'PENDING_VERIFICATION' | 'OBSERVED_SUCCESS' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  settlement_state: string;
  reconciliation_status: string;
  utr_number?: string;
  webhook_verified: boolean;
  expires_at?: string;
  failure_reason?: string;
  created_at: string;
}
