import React from 'react';
import { Link, LinkProps } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn, ARCHITECTURAL_EASE } from './utils';

type LuxuryButtonVariant = 'primary' | 'secondary' | 'subtle' | 'walnut' | 'danger';
type LuxuryButtonSize = 'sm' | 'md' | 'lg';

const variantStyles: Record<LuxuryButtonVariant, string> = {
  primary:
    'bg-[#DCC7A1] text-[#11100E] border border-[#DCC7A1] hover:bg-[#E7D5B5] hover:border-[#E7D5B5]',
  secondary:
    'bg-transparent text-[#DCC7A1] border border-[#DCC7A1] hover:bg-[#DCC7A1]/10 hover:text-[#E7D5B5] hover:border-[#E7D5B5]',
  subtle:
    'bg-[#1C1916] text-[#F8F4EE] border border-[#3B3027] hover:border-[#DCC7A1] hover:text-[#E7D5B5]',
  walnut:
    'bg-[#6F4E37]/25 text-[#F8F4EE] border border-[#6F4E37] hover:bg-[#6F4E37]/40 hover:border-[#DCC7A1]',
  danger:
    'bg-[#6F4E37]/25 text-[#E7D5B5] border border-[#6F4E37] hover:bg-[#6F4E37]/45 hover:text-[#F8F4EE]',
};

const sizeStyles: Record<LuxuryButtonSize, string> = {
  sm: 'px-4 py-2 text-[11px] tracking-[0.18em]',
  md: 'px-6 py-3 text-xs tracking-[0.2em]',
  lg: 'px-8 py-4 text-xs tracking-[0.22em]',
};

const baseClasses =
  'inline-flex items-center justify-center gap-2 rounded-sm font-sans font-medium uppercase transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-1 focus-visible:ring-[#DCC7A1]';

interface LuxuryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: LuxuryButtonVariant;
  size?: LuxuryButtonSize;
}

export const LuxuryButton: React.FC<LuxuryButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}) => {
  return (
    <motion.button
      whileTap={{ scale: props.disabled ? 1 : 0.985 }}
      transition={{ duration: 0.25, ease: ARCHITECTURAL_EASE }}
      className={cn(baseClasses, variantStyles[variant], sizeStyles[size], className)}
      {...(props as any)}
    >
      {children}
    </motion.button>
  );
};

interface LuxuryLinkButtonProps extends LinkProps {
  variant?: LuxuryButtonVariant;
  size?: LuxuryButtonSize;
}

export const LuxuryLinkButton: React.FC<LuxuryLinkButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}) => {
  return (
    <Link
      className={cn(baseClasses, variantStyles[variant], sizeStyles[size], className)}
      {...props}
    >
      {children}
    </Link>
  );
};
