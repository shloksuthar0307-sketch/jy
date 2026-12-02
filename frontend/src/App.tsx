import React from 'react';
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
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { PaymentAdminMasterPage } from './pages/admin/payments/PaymentAdminMasterPage';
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

const AppContent: React.FC = () => {
  const location = useLocation();
  const isPaymentAdmin = location.pathname.startsWith('/admin/payments');

  return (
    <div className={`min-h-screen flex flex-col ${isPaymentAdmin ? 'bg-[#0B0F17]' : 'bg-[#FBFBF9] text-[#121212] selection:bg-[#C5A880] selection:text-white'}`}>
      {!isPaymentAdmin && <Navbar />}
      <main className="flex-grow">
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
