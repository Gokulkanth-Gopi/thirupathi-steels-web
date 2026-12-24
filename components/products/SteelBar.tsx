import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/** Pixel widths of the cut-outs at 1400 px height; all rendered at one scale (scripts/bars), so sizes compare truly. */
const WIDTHS: Record<number, number> = { 8: 60, 10: 76, 12: 91, 16: 120, 20: 150, 25: 188 };
const SIZES = Object.keys(WIDTHS).map(Number);

export function SteelBar({ mm, className }: { mm: number; className?: string }) {
  const size = SIZES.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));
  return (
    <Image
      src={`/images/steel/${size}.webp`}
      alt=""
      width={WIDTHS[size]}
      height={1400}
      sizes="200px"
      quality={88}
      className={cn('w-auto max-w-none', className)}
    />
  );
}
