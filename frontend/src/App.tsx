import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';

import { ProtectedRoute } from './components/common/ProtectedRoute';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';

// Pages
import { Home } from './pages/Home';
import { Shop } from './pages/Shop';
import { ProductDetail } from './pages/ProductDetail';
import { CustomQuotePage } from './pages/CustomQuotePage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { PaymentCallbackPage } from './pages/PaymentCallbackPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { CraftsmanshipPage } from './pages/CraftsmanshipPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { PasswordResetPage } from './pages/PasswordResetPage';
import { EmailVerifyPage } from './pages/EmailVerifyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import {
  FAQPage,
  ShippingPolicyPage,
  ReturnPolicyPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/PolicyPages';

const AdminDashboardPage = React.lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const PaymentAdminMasterPage = React.lazy(() =>
  import('./pages/admin/payments/PaymentAdminMasterPage').then((m) => ({ default: m.PaymentAdminMasterPage }))
);

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Unhandled application error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#11100E] text-[#F8F4EE] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1C1916] border border-[#3B3027] rounded-sm p-8 text-center space-y-4">
            <h1 className="font-serif text-2xl text-[#DCC7A1]">Something Went Wrong</h1>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              An unexpected error occurred while rendering this view. Please reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-6 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-[0.18em] font-medium rounded-sm hover:bg-[#E7D5B5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1]"
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[#B9AD9D]">
    Loading portal...
  </div>
);

const AppContent: React.FC = () => {
  const location = useLocation();
  const isPaymentAdmin = location.pathname.startsWith('/admin/payments');

  return (
    <div className="min-h-screen flex flex-col bg-[#11100E] text-[#F8F4EE] selection:bg-[#DCC7A1] selection:text-[#11100E]">
      <ScrollToTop />
      {!isPaymentAdmin && <Navbar />}
      <main className="flex-grow">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/shop/:slug" element={<ProductDetail />} />
              <Route path="/custom-quote" element={<CustomQuotePage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/payment-callback" element={<PaymentCallbackPage />} />
              <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<PasswordResetPage />} />
              <Route path="/verify-email" element={<EmailVerifyPage />} />
              <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/admin/dashboard" element={<ProtectedRoute requireAdmin><AdminDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/payments/*" element={<ProtectedRoute requireAdmin><PaymentAdminMasterPage /></ProtectedRoute>} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/craftsmanship" element={<CraftsmanshipPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/track-order" element={<OrderTrackingPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/faqs" element={<FAQPage />} />
              <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
              <Route path="/return-policy" element={<ReturnPolicyPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!isPaymentAdmin && <Footer />}
      {!isPaymentAdmin && <CookieConsentBanner />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <AppContent />
        </Router>
      </CartProvider>
    </AuthProvider>
  );
};
