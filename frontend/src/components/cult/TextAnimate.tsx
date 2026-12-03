import React from 'react';
import { motion } from 'framer-motion';
import { cn, ARCHITECTURAL_EASE } from './utils';

interface TextAnimateProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span';
  className?: string;
  highlightWords?: string[];
  highlightClassName?: string;
  delay?: number;
  stagger?: number;
  once?: boolean;
}

/**
 * Cult UI TextAnimate adapted for editorial serif headlines.
 * Slow, restrained vertical reveal without playful bounce.
 */
export const TextAnimate: React.FC<TextAnimateProps> = ({
  text,
  as = 'h2',
  className,
  highlightWords = [],
  highlightClassName = 'italic font-light text-[#DCC7A1]',
  delay = 0,
  stagger = 0.045,
  once = true,
}) => {
  const words = text.split(' ');
  const MotionTag = motion[as] as React.ElementType;

  return (
    <MotionTag
      initial="hidden"
      whileInView="visible"
      viewport={{ once, margin: '-40px' }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren: delay,
          },
        },
      }}
      className={cn('font-serif font-normal text-[#F8F4EE]', className)}
    >
      {words.map((word, idx) => {
        const cleanWord = word.replace(/[.,;:!?]/g, '');
        const isHighlighted = highlightWords.some(
          (hw) => hw.toLowerCase() === cleanWord.toLowerCase()
        );
        return (
          <motion.span
            key={`${word}-${idx}`}
            variants={{
              hidden: { opacity: 0, y: 14 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.7, ease: ARCHITECTURAL_EASE },
              },
            }}
            className={cn('inline-block mr-[0.26em]', isHighlighted && highlightClassName)}
          >
            {word}
          </motion.span>
        );
      })}
    </MotionTag>
  );
};
