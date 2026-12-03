import React from 'react';
import { motion } from 'framer-motion';
import { cn, ARCHITECTURAL_EASE } from './utils';

interface MinimalCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  hoverLift?: boolean;
}

/**
 * Cult UI MinimalCard adapted for architectural showcases and product galleries.
 */
export const MinimalCard: React.FC<MinimalCardProps> = ({
  className,
  children,
  hoverLift = false,
  ...props
}) => {
  return (
    <motion.div
      whileHover={hoverLift ? { y: -3 } : undefined}
      transition={{ duration: 0.45, ease: ARCHITECTURAL_EASE }}
      className={cn(
        'group relative rounded-sm bg-[#1C1916] border border-[#3B3027] overflow-hidden',
        'transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#E7D5B5]/70',
        className
      )}
      {...(props as any)}
    >
      {children}
    </motion.div>
  );
};

interface MinimalCardImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  aspectClassName?: string;
  overlayClassName?: string;
}

export const MinimalCardImage: React.FC<MinimalCardImageProps> = ({
  className,
  aspectClassName = 'aspect-[4/5]',
  overlayClassName,
  alt = '',
  ...props
}) => {
  return (
    <div className={cn('relative w-full overflow-hidden bg-[#11100E]', aspectClassName)}>
      <img
        alt={alt}
        className={cn(
          'w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 opacity-90 group-hover:opacity-100',
          className
        )}
        {...props}
      />
      <div
        className={cn(
          'absolute inset-0 bg-gradient-to-t from-[#11100E] via-[#11100E]/30 to-transparent opacity-80 group-hover:opacity-60 transition-opacity duration-500',
          overlayClassName
        )}
      />
    </div>
  );
};

export const MinimalCardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div className={cn('p-6', className)} {...props} />;

export const MinimalCardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  ...props
}) => (
  <h3
    className={cn(
      'font-serif text-xl font-normal text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors duration-300',
      className
    )}
    {...props}
  />
);

export const MinimalCardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => <p className={cn('text-xs text-[#B9AD9D] font-light leading-relaxed', className)} {...props} />;

export const MinimalCardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn('pt-4 mt-4 border-t border-[#3B3027] flex items-center justify-between', className)}
    {...props}
  />
);
