import React from 'react';
import { cn } from '@/lib/utils';

export interface PageHeroProps extends React.HTMLAttributes<HTMLDivElement> {
  badge?: string;
  title: string;
  description: string;
  breadcrumbCurrent?: string;
}

export function PageHero({
  badge,
  title,
  description,
  breadcrumbCurrent,
  className,
  children,
  ...props
}: PageHeroProps) {
  return (
    <div className={cn('relative bg-accent text-white overflow-hidden', className)} {...props}>
      <div className="absolute inset-0 subtle-grid pointer-events-none" />
      <div className="absolute left-0 inset-y-0 w-2 bg-brand pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-5">
        {breadcrumbCurrent && (
          <div className="font-mono text-xs uppercase tracking-widest text-steel-400">
            <span>Home</span>
            <span className="mx-2 text-hazard">/</span>
            <span className="text-white">{breadcrumbCurrent}</span>
          </div>
        )}

        {badge && <div className="eyebrow text-brand-300">{badge}</div>}

        <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold text-white max-w-4xl">{title}</h1>

        <p className="text-base sm:text-lg text-steel-300 max-w-3xl leading-relaxed">{description}</p>

        {children}
      </div>
      <div className="hazard-bar" />
    </div>
  );
}
