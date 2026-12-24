import React, { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  containerClassName?: string;
  background?: 'field' | 'white' | 'teal' | 'amber';
}

/** One section, one field of colour. */
export function Section({ className, containerClassName, background = 'white', children, ...props }: SectionProps) {
  const backgrounds = {
    field: 'bg-field',
    white: 'bg-white',
    teal: 'bg-brand-800 text-white',
    amber: 'bg-hazard text-accent',
  };

  return (
    <section className={cn('relative py-20 md:py-28 text-accent', backgrounds[background], className)} {...props}>
      <div className={cn('relative max-w-7xl mx-auto px-5 sm:px-6 lg:px-8', containerClassName)}>{children}</div>
    </section>
  );
}
