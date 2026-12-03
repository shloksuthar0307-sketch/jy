import React from 'react';
import { PurchaseMode } from '../../types';
import { Zap, MessageSquare, Sparkles } from 'lucide-react';

export const PurchaseModeBadge: React.FC<{ mode: PurchaseMode; className?: string }> = ({ mode, className = '' }) => {
  if (mode === 'buy_now') {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium tracking-[0.18em] uppercase bg-[#11100E]/90 text-[#DCC7A1] border border-[#3B3027] rounded-sm ${className}`}>
        <Zap className="w-3 h-3 text-[#DCC7A1]" />
        Buy Now
      </span>
    );
  }
  if (mode === 'request_quote') {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium tracking-[0.18em] uppercase bg-[#1C1916]/95 text-[#DCC7A1] border border-[#6F4E37] rounded-sm ${className}`}>
        <MessageSquare className="w-3 h-3 text-[#6F4E37]" />
        Bespoke Quote Only
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium tracking-[0.18em] uppercase bg-[#1C1916]/95 text-[#F8F4EE] border border-[#3B3027] rounded-sm ${className}`}>
      <Sparkles className="w-3 h-3 text-[#DCC7A1]" />
      Standard or Custom
    </span>
  );
};
