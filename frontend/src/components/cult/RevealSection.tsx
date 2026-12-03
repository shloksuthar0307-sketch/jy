import React from 'react';
import { motion } from 'framer-motion';
import { cn, ARCHITECTURAL_EASE } from './utils';

interface RevealSectionProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}

/**
 * Architectural vertical fade-in reveal with slow cubic-bezier easing.
 */
export const RevealSection: React.FC<RevealSectionProps> = ({
  children,
  className,
  delay = 0,
  yOffset = 16,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.75, delay, ease: ARCHITECTURAL_EASE }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
};

interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}

export const StaggerGrid: React.FC<StaggerGridProps> = ({
  children,
  className,
  stagger = 0.08,
}) => {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: stagger },
        },
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.65, ease: ARCHITECTURAL_EASE },
        },
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
};
