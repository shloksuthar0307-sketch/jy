import React from 'react';
import { motion } from 'framer-motion';
import { cn, ARCHITECTURAL_EASE } from './utils';

export interface LuxuryTabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

interface LuxuryTabsProps {
  items: LuxuryTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  layoutId?: string;
  variant?: 'underline' | 'pill';
  className?: string;
}

export const LuxuryTabs: React.FC<LuxuryTabsProps> = ({
  items,
  activeId,
  onChange,
  layoutId = 'luxury-tab-indicator',
  variant = 'underline',
  className,
}) => {
  if (variant === 'pill') {
    return (
      <div
        className={cn(
          'inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#1C1916] border border-[#3B3027] rounded-sm',
          className
        )}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={cn(
                'relative px-4 py-2 text-xs uppercase tracking-[0.16em] font-medium rounded-sm transition-colors duration-300 flex items-center gap-2 whitespace-nowrap',
                isActive ? 'text-[#11100E]' : 'text-[#B9AD9D] hover:text-[#F8F4EE]'
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ duration: 0.35, ease: ARCHITECTURAL_EASE }}
                  className="absolute inset-0 bg-[#DCC7A1] rounded-sm"
                />
              )}
              <span className="relative z-10 flex items-center gap-2">
                {item.icon}
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className={cn('text-[10px]', isActive ? 'text-[#11100E]/75' : 'text-[#B9AD9D]/70')}>
                    ({item.count})
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-8 border-b border-[#3B3027] overflow-x-auto custom-scrollbar', className)}>
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              'relative pb-3.5 text-xs sm:text-sm font-medium tracking-wide flex items-center gap-2 whitespace-nowrap transition-colors duration-300',
              isActive ? 'text-[#DCC7A1]' : 'text-[#B9AD9D] hover:text-[#F8F4EE]'
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="text-[11px] font-mono text-[#B9AD9D]/80">({item.count})</span>
            )}
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ duration: 0.35, ease: ARCHITECTURAL_EASE }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#DCC7A1]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
};
