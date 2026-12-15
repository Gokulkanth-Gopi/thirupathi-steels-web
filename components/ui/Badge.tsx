import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'teal' | 'emerald' | 'amber' | 'rose' | 'slate' | 'outline';
  dot?: boolean;
}

export function Badge({
  className,
  variant = 'teal',
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const variants = {
    teal: 'bg-brand-50 text-brand-800 border-brand-700',
    emerald: 'bg-emerald-50 text-emerald-900 border-emerald-700',
    amber: 'bg-amber-50 text-amber-900 border-amber-600',
    rose: 'bg-rose-50 text-rose-900 border-rose-700',
    slate: 'bg-steel-800 text-steel-100 border-steel-950',
    outline: 'bg-transparent text-steel-700 border-steel-500',
  };

  const dotColors = {
    teal: 'bg-brand',
    emerald: 'bg-emerald-600',
    amber: 'bg-amber-500',
    rose: 'bg-rose-600',
    slate: 'bg-steel-400',
    outline: 'bg-steel-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-xs font-bold border-2 uppercase tracking-wider font-mono',
        variants[variant],
        className
      )}
      {...props}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full', dotColors[variant])} />}
      {children}
    </span>
  );
}
