import React from 'react';
import { cn } from './utils';

export const luxuryInputClassName =
  'w-full px-3.5 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded-sm transition-colors duration-300 focus:outline-none focus:border-[#DCC7A1] hover:border-[#6F4E37]';

export const luxuryLabelClassName =
  'text-[11px] uppercase tracking-[0.18em] font-medium text-[#B9AD9D] block mb-1.5';

interface LuxuryInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: React.ReactNode;
}

export const LuxuryInput = React.forwardRef<HTMLInputElement, LuxuryInputProps>(
  ({ label, icon, className, ...props }, ref) => {
    return (
      <div>
        {label && <label className={luxuryLabelClassName}>{label}</label>}
        <div className="relative">
          {icon && (
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D] pointer-events-none">
              {icon}
            </span>
          )}
          <input
            ref={ref}
            className={cn(luxuryInputClassName, icon && 'pl-10', className)}
            {...props}
          />
        </div>
      </div>
    );
  }
);
LuxuryInput.displayName = 'LuxuryInput';

interface LuxuryTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export const LuxuryTextarea = React.forwardRef<HTMLTextAreaElement, LuxuryTextareaProps>(
  ({ label, className, ...props }, ref) => {
    return (
      <div>
        {label && <label className={luxuryLabelClassName}>{label}</label>}
        <textarea ref={ref} className={cn(luxuryInputClassName, className)} {...props} />
      </div>
    );
  }
);
LuxuryTextarea.displayName = 'LuxuryTextarea';

interface LuxurySelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const LuxurySelect = React.forwardRef<HTMLSelectElement, LuxurySelectProps>(
  ({ label, className, children, ...props }, ref) => {
    return (
      <div>
        {label && <label className={luxuryLabelClassName}>{label}</label>}
        <select ref={ref} className={cn(luxuryInputClassName, 'cursor-pointer', className)} {...props}>
          {children}
        </select>
      </div>
    );
  }
);
LuxurySelect.displayName = 'LuxurySelect';
