import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shield, X, Check } from 'lucide-react';

export const CookieConsentBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('jyoti_cookie_consent');
    if (!consent) {
      setVisible(true);
    }
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem('jyoti_cookie_consent', 'all');
    setVisible(false);
  };

  const handleEssentialOnly = () => {
    localStorage.setItem('jyoti_cookie_consent', 'essential');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 p-4 sm:p-6 bg-[#11100E]/95 backdrop-blur-md border-t border-[#3B3027] shadow-2xl">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded bg-[#1C1916] border border-[#3B3027] text-[#DCC7A1] shrink-0 mt-0.5">
            <Shield className="w-5 h-5" />
          </div>
          <div className="text-xs text-[#B9AD9D] leading-relaxed max-w-3xl">
            <span className="font-semibold text-[#F8F4EE] block mb-1">
              Data Privacy & Cookie Consent (DPDP Act 2023)
            </span>
            Jyoti Engineering uses strictly essential cookies and encryption protocols for secure customer authentication, checkout, and quotation management in compliance with India's Digital Personal Data Protection Act, 2023. We do not sell your personal data or architectural blueprints. Read our{' '}
            <Link to="/privacy-policy" className="text-[#DCC7A1] underline hover:text-[#E7D5B5]">
              Privacy Policy
            </Link>{' '}
            to learn about your data rights.
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
          <button
            onClick={handleEssentialOnly}
            className="flex-1 md:flex-none px-4 py-2 border border-[#3B3027] text-xs font-semibold text-[#B9AD9D] hover:text-[#F8F4EE] hover:border-[#DCC7A1] rounded-sm transition-colors uppercase tracking-wider"
          >
            Essential Only
          </button>
          <button
            onClick={handleAcceptAll}
            className="flex-1 md:flex-none px-5 py-2 bg-[#DCC7A1] text-[#11100E] text-xs font-semibold uppercase tracking-wider rounded-sm hover:bg-[#E7D5B5] transition-colors flex items-center justify-center gap-1.5 shadow"
          >
            <Check className="w-4 h-4" />
            <span>Accept All</span>
          </button>
        </div>
      </div>
    </div>
  );
};
