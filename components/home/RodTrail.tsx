'use client';

import React, { useEffect, useRef } from 'react';


/**
 * One TMT rod that runs down the page gutter past its child sections as you scroll, crosses over between them,
 * and folds into a bundle in the strip after the last one.
 */
export function RodTrail({ children }: { children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const wrapEl = wrap.current!;
    const stripEl = strip.current!;
    const svgEl = svg.current!;
    const paths = svgEl.querySelectorAll('[mask] path, mask path');
    const reveal = svgEl.querySelector<SVGPathElement>('mask path')!;
    const tag = svgEl.querySelector<SVGGElement>('[data-tag]')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let total = 0;
    let marks: [length: number, lowest: number][] = []; // how far down the rod has come after each piece
    let shown = 0;
    let frame = 0;

    const layout = () => {
      const w = wrapEl.clientWidth;
      const pad = w >= 1024 ? 32 : w >= 640 ? 24 : 16;
      const gutter = Math.max(0, (w - 1280) / 2) + pad;
      const thick = Math.min(14, pad * 0.45);
      const left = Math.min(gutter / 2, 48);
      const right = w - left;
      const r = Math.min(40, gutter - left);

      let x = right;
      let d = `M${x} -20`;
      let py = -20;
      marks = [[0, py]];
      // Worked out by hand: asking the browser for points along the path froze the page for most of a second.
      const go = (length: number, y: number) => marks.push([marks[marks.length - 1][0] + length, (py = y)]);
      const BEND = 1.623; // length of a quarter turn, in radii
      const cross = (y: number) => {
        const to = x === right ? left : right;
        const s = Math.sign(to - x);
        d += `V${y - r}Q${x} ${y} ${x + s * r} ${y}H${to - s * r}Q${to} ${y} ${to} ${y + r}`;
        go(y - r - py, y - r);
        go(BEND * r, y);
        go(Math.abs(to - x) - 2 * r, y);
        go(BEND * r, y + r);
        x = to;
      };
      // Sections only: the first join is the stats strip, too shallow to turn in; the last child is our own strip.
      const kids = [...wrapEl.children].filter((el) => el !== svgEl && el !== stripEl) as HTMLElement[];
      kids.slice(2).forEach((el) => cross(el.offsetTop));

      // hairpins: the bundle
      const gap = thick * 1.35;
      const rows = 6;
      const y0 = stripEl.offsetTop + (stripEl.offsetHeight - gap * (rows - 1)) / 2;
      const s = x === right ? -1 : 1;
      const a = x + s * r;
      const b = s < 0 ? gutter + gap : w - gutter - gap;
      const near = s < 0 ? w - gutter - gap : gutter + gap;
      d += `V${y0 - r}Q${x} ${y0} ${a} ${y0}`;
      go(y0 - r - py, y0 - r);
      go(BEND * r, y0);
      let px = a;
      for (let i = 0; i < rows; i++) {
        const y = y0 + i * gap;
        const end = i % 2 ? near : b;
        d += `H${end}`;
        go(Math.abs(end - px), y);
        px = end;
        if (i < rows - 1) {
          d += `A${gap / 2} ${gap / 2} 0 0 ${s > 0 === (i % 2 === 0) ? 1 : 0} ${end} ${y + gap}`;
          go((Math.PI * gap) / 2, y + gap);
        }
      }

      svgEl.setAttribute('viewBox', `0 0 ${w} ${wrapEl.offsetHeight}`);
      paths.forEach((p) => p.setAttribute('d', d));
      svgEl.style.setProperty('--rod', `${thick}px`);
      total = reveal.getTotalLength();
      reveal.style.strokeDasharray = `${total}`;
      tag.setAttribute('transform', `translate(${b - s * gap * 2} ${y0 + gap * 2.5})`);
      paint();
    };

    const paint = () => {
      reveal.style.strokeDashoffset = `${total - shown}`;
      tag.style.opacity = shown > total - 4 ? '1' : '0';
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const y = innerHeight * 0.72 - wrapEl.getBoundingClientRect().top;
      const next = marks.findIndex(([, lowest]) => lowest > y);
      let target = total;
      if (next === 0) target = 0;
      else if (next > 0) {
        const [l0, y0] = marks[next - 1];
        const [l1, y1] = marks[next];
        target = l0 + ((y - y0) / (y1 - y0)) * (l1 - l0);
      }
      if (target === shown) return;
      shown = Math.abs(target - shown) < 2 ? target : shown + (target - shown) * 0.12;
      paint();
    };

    const resize = new ResizeObserver(() => {
      layout();
      if (still) {
        shown = total;
        paint();
      }
    });
    resize.observe(wrapEl);
    if (!still) tick();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, []);

  return (
    <div ref={wrap} className="relative">
      {children}
      <div ref={strip} className="h-40 md:h-52 bg-white" />
      <svg
        ref={svg}
        aria-hidden="true"
        className="absolute inset-0 z-10 w-full h-full pointer-events-none overflow-hidden"
        fill="none"
      >
        <mask id="rod-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <path stroke="#fff" style={{ strokeWidth: 'calc(var(--rod) + 2px)' }} />
        </mask>
        <g mask="url(#rod-reveal)">
          <path stroke="#39434a" style={{ strokeWidth: 'var(--rod)' }} />
          <path stroke="#7f8b94" strokeDasharray="3 6" style={{ strokeWidth: 'calc(var(--rod) * 0.8)' }} />
          <path stroke="#c2cbd1" strokeOpacity="0.55" style={{ strokeWidth: 'calc(var(--rod) * 0.16)' }} />
        </g>
        {/* yellow mill tag, shown once the bundle is complete */}
        <g data-tag className="opacity-0 transition-opacity duration-300">
          <rect x="-14" y="-6" width="28" height="46" fill="#FFB000" />
          <path d="M-8 10H8M-8 18H8M-8 26H3" stroke="#12191D" strokeWidth="2.5" />
        </g>
      </svg>
    </div>
  );
}
