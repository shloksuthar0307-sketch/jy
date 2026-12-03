import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn, ARCHITECTURAL_EASE } from './utils';

export interface ExpandableItem {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  content: React.ReactNode;
}

interface ExpandableShowcaseProps {
  items: ExpandableItem[];
  defaultOpenId?: string;
  className?: string;
}

/**
 * Cult UI Expandable Showcase adapted for architectural specifications,
 * craftsmanship stages, and FAQ entries.
 */
export const ExpandableShowcase: React.FC<ExpandableShowcaseProps> = ({
  items,
  defaultOpenId,
  className,
}) => {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId ?? items[0]?.id ?? null);

  return (
    <div className={cn('divide-y divide-[#3B3027] border-y border-[#3B3027]', className)}>
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="bg-[#1C1916]/60 transition-colors hover:bg-[#1C1916]">
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 focus:outline-none"
            >
              <div className="space-y-1">
                {item.eyebrow && (
                  <span className="text-[10px] uppercase tracking-[0.22em] text-[#DCC7A1] font-medium block">
                    {item.eyebrow}
                  </span>
                )}
                <h3 className="font-serif text-lg sm:text-xl text-[#F8F4EE] font-normal">
                  {item.title}
                </h3>
                {item.subtitle && (
                  <p className="text-xs text-[#B9AD9D] font-light">{item.subtitle}</p>
                )}
              </div>
              <motion.span
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ duration: 0.35, ease: ARCHITECTURAL_EASE }}
                className="p-2 border border-[#3B3027] rounded-sm text-[#DCC7A1] shrink-0"
              >
                <ChevronDown className="w-4 h-4" />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: ARCHITECTURAL_EASE }}
                  className="overflow-hidden"
                >
                  <div className="px-6 pb-6 pt-1 text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed border-t border-[#3B3027]/50">
                    {item.content}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};
