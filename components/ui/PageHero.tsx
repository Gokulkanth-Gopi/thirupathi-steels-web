import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface PageHeroProps {
  title: string;
  description: string;
  tone?: 'field' | 'teal' | 'amber';
  /** A steel cut-out from /images/steel. It hangs over the edge into the next section. */
  picture?: 'ends' | 'loop' | 'cage' | 'cross';
  children?: React.ReactNode;
}

const TONES = {
  field: 'bg-field text-accent',
  teal: 'bg-brand-800 text-white',
  amber: 'bg-hazard text-accent',
};

// Each cut-out runs off the right edge of the screen, the way long steel does.
const PICTURES = {
  ends: { w: 2400, h: 1500, box: 'right-0 bottom-0 w-full lg:w-[57%] lg:translate-y-12' },
  loop: { w: 2400, h: 1500, box: 'right-0 bottom-0 w-full lg:w-[57%] lg:bottom-auto lg:top-0' },
  cage: { w: 1100, h: 1700, box: 'right-[14%] lg:right-[10%] -bottom-24 lg:-bottom-28 w-[62%] sm:w-[44%] lg:w-[34%]' },
  cross: { w: 2400, h: 1300, box: 'right-0 inset-y-0 !h-full w-full object-cover object-left lg:w-[60%] lg:left-auto' },
};

export function PageHero({ title, description, tone = 'field', picture, children }: PageHeroProps) {
  const p = picture && PICTURES[picture];
  return (
    <div className={cn('relative z-[1]', TONES[tone], picture === 'cage' && 'overflow-hidden')}>
      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-14 md:pt-20 pb-10 lg:pb-24 lg:min-h-[500px] flex flex-col justify-center">
        <div className={cn(p && 'lg:w-[42%]')}>
          <h1 className="text-4xl md:text-5xl text-balance">{title}</h1>
          <p className="mt-4 text-base md:text-lg leading-relaxed opacity-80 max-w-md text-pretty">{description}</p>
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>
      {picture && p && (
        <div className="relative h-[300px] sm:h-[420px] lg:static lg:h-0 pointer-events-none overflow-hidden lg:overflow-visible">
          <Image
            src={`/images/steel/${picture}.webp`}
            alt=""
            width={p.w}
            height={p.h}
            priority
            sizes="(max-width: 1024px) 100vw, 64vw"
            quality={88}
            className={cn('absolute h-auto', p.box)}
          />
        </div>
      )}
    </div>
  );
}
