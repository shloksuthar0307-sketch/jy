import React, { useEffect } from 'react';
import { X } from 'lucide-react';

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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center">
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity" onClick={onClose} />
        
        <div className="relative w-full max-w-2xl transform overflow-hidden rounded-sm bg-[#1C1916] p-6 text-left shadow-2xl transition-all border border-[#3B3027]">
          <div className="flex items-center justify-between pb-4 border-b border-[#3B3027]">
            <h3 className="font-serif text-xl font-normal text-[#F8F4EE]">{title}</h3>
            <button
              onClick={onClose}
              className="p-1 text-[#B9AD9D] hover:text-[#E7D5B5] focus:outline-none"
              aria-label="Close Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-4 text-[#B9AD9D]">{children}</div>
        </div>
      </div>
    </div>
  );
};
