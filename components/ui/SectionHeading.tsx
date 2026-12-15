import React from 'react';
import { cn } from '@/lib/utils';

export interface SectionHeadingProps extends React.HTMLAttributes<HTMLDivElement> {
  badge?: string;
  title: string;
  subtitle?: string;
  centered?: boolean;
  light?: boolean;
}

export function SectionHeading({
  badge,
  title,
  subtitle,
  centered = false,
  light = false,
  className,
  ...props
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'max-w-3xl space-y-3 mb-8 md:mb-12 border-l-4 pl-5',
        light ? 'border-hazard' : 'border-brand',
        centered && 'mx-auto',
        className
      )}
      {...props}
    >
      {badge && <span className={cn('eyebrow', light ? 'text-brand-200' : 'text-brand-700')}>{badge}</span>}
      <h2
        className={cn(
          'text-4xl sm:text-5xl md:text-6xl font-extrabold',
          light ? 'text-white' : 'text-accent'
        )}
      >
        {title}
      </h2>
      {subtitle && (
        <p className={cn('text-base sm:text-lg leading-relaxed', light ? 'text-steel-300' : 'text-steel-600')}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
