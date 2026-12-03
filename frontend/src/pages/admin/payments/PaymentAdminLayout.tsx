import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import {
  LayoutDashboard,
  Receipt,
  CreditCard,
  QrCode,
  Webhook,
  Scale,
  Users,
  RotateCcw,
  FileBarChart,
  ShieldAlert,
  Activity,
  UserCheck,
  Settings,
  Menu,
  X,
  ExternalLink,
  CircleDot,
  ArrowLeft,
} from 'lucide-react';

interface PaymentAdminLayoutProps {
  children: React.ReactNode;
  activeSection: string;
  onNavigate: (sectionId: string) => void;
}

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, badge: null },
  { id: 'transactions', label: 'Transactions', icon: Receipt, badge: null },
  { id: 'payments', label: 'Payments Lifecycle', icon: CreditCard, badge: null },
  { id: 'upi-qr', label: 'UPI QR Management', icon: QrCode, badge: 'Live' },
  { id: 'webhooks', label: 'Webhooks', icon: Webhook, badge: null },
  { id: 'reconciliation', label: 'Reconciliation', icon: Scale, badge: null },
  { id: 'customers', label: 'Customers', icon: Users, badge: null },
  { id: 'refunds', label: 'Refunds', icon: RotateCcw, badge: null },
  { id: 'reports', label: 'Reports', icon: FileBarChart, badge: null },
  { id: 'audit-logs', label: 'Audit Logs', icon: ShieldAlert, badge: null },
  { id: 'system-health', label: 'System Health', icon: Activity, badge: null },
  { id: 'users', label: 'Admin Users', icon: UserCheck, badge: 'RBAC' },
  { id: 'settings', label: 'Settings', icon: Settings, badge: null },
];

export const PaymentAdminLayout: React.FC<PaymentAdminLayoutProps> = ({
  children,
  activeSection,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userRole = user?.role || 'SUPER_ADMIN';

  return (
    <div className="min-h-screen bg-[#11100E] text-[#F8F4EE]">
      {/* Mobile Top Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#1C1916] border-b border-[#3B3027] text-[#F8F4EE] sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#B9AD9D] hover:text-[#E7D5B5]"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-sm bg-[#11100E] text-[#DCC7A1] flex items-center justify-center font-serif font-semibold text-sm border border-[#6F4E37]">
              JM
            </div>
            <div>
              <div className="font-serif text-base tracking-wide text-[#F8F4EE]">JyotiMirrors</div>
              <div className="text-[10px] text-[#DCC7A1] uppercase tracking-[0.2em] font-mono">
                YouPI Gateway
              </div>
            </div>
          </div>
        </div>
        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[11px] font-medium bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
          <CircleDot size={10} className="animate-pulse text-[#DCC7A1]" /> Live
        </span>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#1C1916] border-r border-[#3B3027] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 bg-architectural-grain ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand header */}
          <div className="p-5 border-b border-[#3B3027] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-sm bg-[#11100E] border border-[#6F4E37] flex items-center justify-center text-[#DCC7A1] font-serif font-semibold text-base">
                JM
              </div>
              <div>
                <div className="font-serif text-[#F8F4EE] text-base tracking-wide">JyotiMirrors</div>
                <div className="text-[10px] text-[#DCC7A1] font-mono tracking-[0.18em] uppercase">
                  PAYMENT GATEWAY
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-[#B9AD9D] hover:text-[#E7D5B5]"
            >
              <X size={18} />
            </button>
          </div>

          {/* Connected Gateway Status Badge */}
          <div className="mx-4 my-3.5 px-3 py-2 rounded-sm bg-[#11100E] border border-[#3B3027] text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#DCC7A1] animate-pulse" />
              <span className="text-[#F8F4EE] font-medium font-mono text-[11px]">YouPI-PG Core</span>
            </div>
            <span className="text-[10px] text-[#DCC7A1] bg-[#1C1916] px-1.5 py-0.5 rounded-sm border border-[#3B3027] font-mono">
              PORT 6100
            </span>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1 custom-scrollbar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-sm text-xs font-medium tracking-wide transition-all duration-300 ${
                    isActive
                      ? 'bg-[#11100E] text-[#DCC7A1] border border-[#DCC7A1]/60'
                      : 'text-[#B9AD9D] border border-transparent hover:text-[#F8F4EE] hover:bg-[#11100E]/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={16} className={isActive ? 'text-[#DCC7A1]' : 'text-[#B9AD9D]'} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-sm border ${
                        isActive
                          ? 'bg-[#DCC7A1] text-[#11100E] border-[#DCC7A1]'
                          : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* User profile & Storefront return */}
          <div className="p-3.5 border-t border-[#3B3027] bg-[#11100E]/60 space-y-2.5">
            <div className="flex items-center gap-2.5 px-1.5 py-1 overflow-hidden">
              <div className="w-8 h-8 rounded-sm bg-[#1C1916] border border-[#3B3027] flex items-center justify-center text-xs font-serif text-[#DCC7A1] shrink-0">
                {user?.first_name ? user.first_name[0] : 'A'}
              </div>
              <div className="truncate">
                <div className="text-xs font-medium text-[#F8F4EE] truncate">
                  {user?.email || 'admin@jyoti.in'}
                </div>
                <div className="text-[10px] font-mono text-[#DCC7A1] uppercase">{userRole}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Link
                to="/admin/dashboard"
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-sm bg-[#1C1916] border border-[#3B3027] hover:border-[#DCC7A1] text-[#F8F4EE] hover:text-[#E7D5B5] text-xs font-medium transition-colors"
                title="Return to Main Orders & Quotations Admin"
              >
                <ArrowLeft size={13} />
                <span>Orders Admin</span>
              </Link>
              <Link
                to="/shop"
                className="p-2 rounded-sm bg-[#1C1916] border border-[#3B3027] hover:border-[#DCC7A1] text-[#B9AD9D] hover:text-[#E7D5B5] transition-colors"
                title="Open Storefront in New Tab"
                target="_blank"
              >
                <ExternalLink size={14} />
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-[#11100E]">
          {/* Top Bar on Desktop */}
          <div className="hidden lg:flex items-center justify-between px-8 py-4 border-b border-[#3B3027] bg-[#11100E]/90 backdrop-blur sticky top-0 z-30">
            <div className="flex items-center gap-2 text-xs text-[#B9AD9D] tracking-wide">
              <span>Admin</span>
              <span className="text-[#6F4E37]">/</span>
              <span className="text-[#DCC7A1] font-medium capitalize">
                {activeSection.replace('-', ' ')}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-1 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[11px] font-mono text-[#B9AD9D]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#DCC7A1] animate-pulse" />
                <span>UPI Sovereign Gateway Connected</span>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
};
