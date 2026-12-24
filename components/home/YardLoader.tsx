import React from 'react';
import { preload } from 'react-dom';

/** Bars of a hexagonal bundle, bottom row first: [x, y] in bar widths from the centre. */
const BARS = [2, 1, 0, -1, -2].flatMap((row) => {
  const n = 5 - Math.abs(row);
  return Array.from({ length: n }, (_, i) => [i - (n - 1) / 2, row * 0.866]);
});
const LAND = 40; // ms between bars

const hexagon = (cx: number, cy: number, r: number) =>
  Array.from({ length: 7 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return `${(cx + r * Math.cos(a)).toFixed(1)}px ${(cy + r * Math.sin(a)).toFixed(1)}px`;
  }).join(',');

/**
 * Lets the last bar land and the tie close, then opens the bundle's own hexagon onto the yard.
 * Resolves when the yard is in full view.
 */
export async function openYard(loader: HTMLElement, yard: HTMLElement) {
  const tie = loader.querySelector('[data-tie]')!;
  await Promise.allSettled(tie.getAnimations().map((a) => a.finished));

  const box = tie.getBoundingClientRect();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) / Math.cos(Math.PI / 6);
  const hole = (r: number) => `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${hexagon(cx, cy, r)},0 0)`;
  const bundle = box.width * 0.42; // just inside the tie, so for a moment the tie frames the yard
  const duration = 1100;

  yard.animate({ transform: ['scale(1.18)', 'none'] }, { duration, easing: 'cubic-bezier(.3,0,.2,1)' });
  await loader
    .animate(
      [
        { clipPath: hole(0), easing: 'cubic-bezier(.2,0,0,1)' },
        { clipPath: hole(bundle), offset: 0.35, easing: 'cubic-bezier(.7,0,.3,1)' },
        { clipPath: hole(far) },
      ],
      { duration, fill: 'forwards' },
    )
    .finished.catch(() => {});
}

/** Loading screen of the homepage. Plain CSS, so it moves before any script has arrived. */
export function YardLoader({ ref }: { ref: React.Ref<HTMLDivElement> }) {
  // the largest file of the 3D yard sets off with the page instead of after its scripts
  preload('/images/hero/yard/light.gz.bin', { as: 'fetch', crossOrigin: 'anonymous', fetchPriority: 'low' });
  return (
    <div
      ref={ref}
      role="status"
      className="yard-loader fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-hazard text-accent motion-reduce:hidden"
    >
      <noscript>
        <style>{'.yard-loader{display:none}'}</style>
      </noscript>
      <div aria-hidden="true" className="relative [--bar:clamp(44px,12vmin,76px)] w-[calc(var(--bar)*5)] h-[calc(var(--bar)*4.5)]">
        {BARS.map(([x, y], i) => (
          <span
            key={i}
            className="yard-bar absolute left-1/2 top-1/2 w-[--bar] h-[--bar]"
            style={
              {
                margin: `calc(var(--bar) * ${y - 0.5}) 0 0 calc(var(--bar) * ${x - 0.5})`,
                '--turn': `${(i * 67) % 180}deg`,
                '--land': `${i * LAND}ms`,
              } as React.CSSProperties
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a 3 KB picture that must not wait for the optimiser */}
            <img src="/images/steel/face.webp" alt="" width={160} height={160} className="w-full h-full rotate-[--turn]" />
          </span>
        ))}
        <div className="absolute inset-0 overflow-hidden [clip-path:polygon(25%_0,75%_0,100%_50%,75%_100%,25%_100%,0_50%)]">
          <div className="yard-glint h-full w-1/2" />
        </div>
        <svg
          data-tie
          viewBox="-3 -2.7 6 5.4"
          className="yard-tie absolute left-1/2 top-1/2 w-[calc(var(--bar)*6)] h-[calc(var(--bar)*5.4)] -ml-[calc(var(--bar)*3)] -mt-[calc(var(--bar)*2.7)]"
          style={{ animationDelay: `${BARS.length * LAND + 330}ms` }}
        >
          <path
            d="M2.53 .29A.55.55 0 0 0 2.53 -.29L1.53 -2.02A.55.55 0 0 0 1.03 -2.3H-1.03A.55.55 0 0 0 -1.53 -2.02L-2.53 -.29A.55.55 0 0 0 -2.53 .29L-1.53 2.02A.55.55 0 0 0 -1.03 2.3H1.03A.55.55 0 0 0 1.53 2.02Z"
            fill="none"
            stroke="currentColor"
            strokeWidth=".09"
          />
        </svg>
      </div>
      <p className="mt-10 font-display text-2xl font-bold uppercase leading-none tracking-wide">Thirupathi Steels</p>
      <p className="mt-2 text-base">Opening the yard</p>
    </div>
  );
}
