import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { ARCHITECTURAL_EASE } from '../cult';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4 text-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 bg-[#11100E]/85 backdrop-blur-sm"
              onClick={onClose}
            />

            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.35, ease: ARCHITECTURAL_EASE }}
              className="relative w-full max-w-2xl overflow-hidden rounded-sm bg-[#1C1916] bg-architectural-grain p-6 sm:p-8 text-left border border-[#3B3027]"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#3B3027]">
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#F8F4EE]">{title}</h3>
                <button
                  onClick={onClose}
                  className="p-1.5 text-[#B9AD9D] hover:text-[#E7D5B5] border border-transparent hover:border-[#3B3027] rounded-sm transition-colors focus:outline-none"
                  aria-label="Close Modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-5 text-[#B9AD9D]">{children}</div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};
