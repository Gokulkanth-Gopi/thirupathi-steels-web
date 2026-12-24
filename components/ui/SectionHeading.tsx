import React from 'react';
import { cn } from '@/lib/utils';

export interface SectionHeadingProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  subtitle?: string;
}

export function SectionHeading({ title, subtitle, className, ...props }: SectionHeadingProps) {
  return (
    <div className={cn('max-w-2xl mb-10 md:mb-12', className)} {...props}>
      <h2 className="text-3xl md:text-4xl text-balance">{title}</h2>
      {subtitle && <p className="mt-3 text-base md:text-lg leading-relaxed opacity-75 max-w-xl text-pretty">{subtitle}</p>}
    </div>
  );
}
