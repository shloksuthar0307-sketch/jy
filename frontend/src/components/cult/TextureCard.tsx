import React from 'react';
import { cn } from './utils';

interface TextureCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  interactive?: boolean;
  innerFrame?: boolean;
}

/**
 * Cult UI TextureCard adapted to JyotiMirrors Dark Luxury:
 * Matte #1C1916 surface, 1px #3B3027 structural border, subtle grain texture,
 * and optional inner architectural hairline. Never glossy or neon.
 */
export const TextureCard = React.forwardRef<HTMLDivElement, TextureCardProps>(
  ({ className, children, interactive = false, innerFrame = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'relative rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] bg-architectural-grain overflow-hidden',
          'transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
          interactive && 'hover:border-[#E7D5B5]/70',
          className
        )}
        {...props}
      >
        {innerFrame ? (
          <div className="m-1.5 border border-[#3B3027]/60 rounded-sm h-[calc(100%-0.75rem)]">
            {children}
          </div>
        ) : (
          children
        )}
      </div>
    );
  }
);
TextureCard.displayName = 'TextureCard';

export const TextureCardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div className={cn('px-6 pt-6 pb-4', className)} {...props} />;

export const TextureCardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  ...props
}) => (
  <h3
    className={cn('font-serif text-xl sm:text-2xl font-normal text-[#F8F4EE] tracking-wide', className)}
    {...props}
  />
);

export const TextureCardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => <p className={cn('text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed', className)} {...props} />;

export const TextureCardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => <div className={cn('px-6 py-4', className)} {...props} />;

export const TextureCardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn('px-6 py-4 border-t border-[#3B3027] bg-[#11100E]/40', className)}
    {...props}
  />
);

export const TextureSeparator: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('h-px w-full bg-[#3B3027]', className)} />
);
