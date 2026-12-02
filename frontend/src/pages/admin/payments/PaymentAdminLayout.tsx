import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
  Shield,
  CircleDot,
  ArrowLeft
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
  const [isDarkMode, setIsDarkMode] = useState(true);

  const userRole = user?.role || 'SUPER_ADMIN';

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-[#0B0F17] text-[#E2E8F0]' : 'bg-[#F8FAFC] text-[#1E293B]'}`}>
      {/* Mobile Top Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#0F172A] border-b border-slate-800 text-white sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm border border-emerald-500/30">
              JE
            </div>
            <div>
              <div className="font-semibold text-sm tracking-wide">Jyoti Engineering</div>
              <div className="text-[10px] text-emerald-400 uppercase tracking-widest font-mono">YouPI Gateway</div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CircleDot size={10} className="animate-pulse" /> Live
          </span>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0F172A] border-r border-slate-800/80 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:h-screen lg:sticky lg:top-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand header */}
          <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-bold text-base shadow-lg shadow-emerald-500/20">
                JE
              </div>
              <div>
                <div className="font-bold text-slate-100 text-sm tracking-tight">Jyoti Engineering</div>
                <div className="text-[11px] text-emerald-400 font-mono tracking-wider font-semibold">
                  PAYMENT GATEWAY
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>

          {/* Connected Gateway Status Badge */}
          <div className="mx-4 my-3 px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="text-slate-300 font-medium font-mono text-[11px]">YouPI-PG Core</span>
            </div>
            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-mono">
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
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} className={isActive ? 'text-emerald-400' : 'text-slate-400'} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-emerald-400/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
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
          <div className="p-3 border-t border-slate-800/80 bg-slate-900/50 space-y-2">
            <div className="flex items-center justify-between px-2 py-1">
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-slate-300">
                  {user?.first_name ? user.first_name[0] : 'A'}
                </div>
                <div className="truncate">
                  <div className="text-xs font-medium text-slate-200 truncate">
                    {user?.email || 'admin@jyoti.in'}
                  </div>
                  <div className="text-[10px] font-mono text-emerald-400 uppercase">
                    {userRole}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Link
                to="/admin/dashboard"
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
                title="Return to Main Orders & Quotations Admin"
              >
                <ArrowLeft size={13} />
                <span>Orders Admin</span>
              </Link>
              <Link
                to="/shop"
                className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                title="Open Storefront in New Tab"
                target="_blank"
              >
                <ExternalLink size={14} />
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          {/* Top Bar on Desktop */}
          <div className="hidden lg:flex items-center justify-between px-8 py-4 border-b border-slate-800/80 bg-[#0F172A]/70 backdrop-blur sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Admin</span>
                <span>/</span>
                <span className="text-slate-200 font-medium capitalize">{activeSection.replace('-', ' ')}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Environment tag */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700/80 text-[11px] font-mono text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>UPI Sovereign Gateway Connected</span>
              </div>

              {/* Theme toggle */}
              <button
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors text-xs font-medium"
                title="Toggle Theme"
              >
                {isDarkMode ? '☀️ Light' : '🌙 Dark'}
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
