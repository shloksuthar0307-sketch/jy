import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Shield, Check } from 'lucide-react';
import { ARCHITECTURAL_EASE, LuxuryButton } from '../cult';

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

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 32, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.45, ease: ARCHITECTURAL_EASE }}
          className="fixed bottom-0 inset-x-0 z-50 p-4 sm:p-6 bg-[#1C1916]/95 backdrop-blur-md border-t border-[#3B3027]"
        >
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#DCC7A1] shrink-0 mt-0.5">
                <Shield className="w-5 h-5" />
              </div>
              <div className="text-xs text-[#B9AD9D] leading-relaxed max-w-3xl font-light">
                <span className="font-medium text-[#F8F4EE] block mb-1 tracking-wide">
                  Data Privacy & Cookie Consent (DPDP Act 2023)
                </span>
                JyotiMirrors uses strictly essential cookies and encryption protocols for secure customer authentication, checkout, and quotation management in compliance with India&apos;s Digital Personal Data Protection Act, 2023. We do not sell your personal data or architectural blueprints. Read our{' '}
                <Link to="/privacy-policy" className="text-[#DCC7A1] underline hover:text-[#E7D5B5]">
                  Privacy Policy
                </Link>{' '}
                to learn about your data rights.
              </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
              <LuxuryButton
                variant="subtle"
                size="sm"
                onClick={handleEssentialOnly}
                className="flex-1 md:flex-none"
              >
                Essential Only
              </LuxuryButton>
              <LuxuryButton
                variant="primary"
                size="sm"
                onClick={handleAcceptAll}
                className="flex-1 md:flex-none"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Accept All</span>
              </LuxuryButton>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
