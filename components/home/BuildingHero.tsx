'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useShopContact } from '@/components/layout/ShopContactContext';
import { cn } from '@/lib/utils';
import { YardLoader, openYard } from './YardLoader';

const HEADLINE = 'text-4xl sm:text-5xl lg:text-6xl max-w-xl text-balance';
const FADE =
  'invisible opacity-0 transition-[opacity,visibility] duration-300 data-[on=true]:visible data-[on=true]:opacity-100 absolute ';
const TOP = 'inset-x-0 top-0 px-5 pt-8 pb-16 bg-gradient-to-b from-60% to-transparent lg:bg-none ';
// Large screens carry the giant word inside the 3D scene, so the caption drops to a single line in the corner.
const LINE = FADE + TOP + 'lg:inset-x-auto lg:top-auto lg:left-[6vw] lg:bottom-[7vh] lg:max-w-sm lg:p-0 ';
const LINE_TEXT = 'text-3xl sm:text-4xl lg:text-2xl text-balance ';

const CALLOUTS = [
  {
    value: 'Fe 550D',
    note: 'Certified primary & secondary rebars',
    top: 'lg:top-[14%]',
  },
  {
    value: '8 – 25 mm',
    note: 'Complete construction range',
    top: 'lg:top-[42%]',
  },
  {
    value: 'Weighbridge',
    note: 'Electronic weight verification',
    top: 'lg:top-[70%]',
  },
];

// Fetched while the page hydrates, not after it.
const sceneModule =
  typeof window !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? import('./buildingScene')
    : undefined;
sceneModule?.catch(() => {}); // the effect below deals with a failure

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Scroll to scene progress. The story opens in the yard (scene 1 to 0.915), which gets a quarter of the scroll. */
const IN_YARD = 0.25;
const toScene = (t: number) =>
  t < IN_YARD ? 1 - (t * 0.085) / IN_YARD : 0.915 * (1 - Math.min(1, (t - IN_YARD) / (0.97 - IN_YARD)));

/** Which caption shows at each stretch of scene; the gaps are deliberate, so the scene plays alone. */
const CALLOUT_CAPTION = 2;
function captionAt(p: number) {
  if (p > 0.984) return 0;
  if (p > 0.8 && p < 0.89) return 1;
  if (p > 0.65 && p < 0.745) return CALLOUT_CAPTION;
  if (p > 0.46 && p < 0.58) return 3;
  if (p > 0.31 && p < 0.4) return 4;
  return p < 0.09 ? 5 : -1;
}

/** The loading screen belongs to arriving at the site, not to coming back from another page. */
let arrived = false;
const LONGEST_WAIT = 5000; // then the still picture of the yard takes over until the scene is ready

function Actions() {
  const contact = useShopContact();
  return (
    <div className="mt-6 md:mt-8 flex flex-wrap gap-3">
      <Button href="/live-stock" variant="primary" size="lg">
        <span>View live stock</span>
        <ArrowRight aria-hidden="true" className="w-5 h-5" />
      </Button>
      <Button href={contact.whatsapp.link} variant="outline" size="lg">
        <MessageCircle aria-hidden="true" className="w-5 h-5" />
        <span>WhatsApp us</span>
      </Button>
    </div>
  );
}

export function BuildingHero() {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const loader = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(!arrived);
  // Without WebGL, or with reduced motion, the hero is the poster and the headline.
  const [isStatic, setIsStatic] = useState(false);

  useEffect(() => {
    const trackEl = track.current!;
    let covered = !!loader.current;
    const uncover = () => {
      covered = false;
      arrived = true;
      setLoading(false);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsStatic(true);
      uncover();
      return;
    }
    const stageEl = stage.current!;
    const canvasEl = canvas.current!;
    const whiteEl = white.current!;
    const captions = stageEl.querySelectorAll<HTMLElement>('[data-on]');
    const lines = stageEl.querySelectorAll('[data-line]');
    const callouts = stageEl.querySelectorAll<HTMLElement>('[data-callout]');
    const lite = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
    let cancelled = false;
    let cleanup = () => {};

    let opening: Promise<void> | undefined;
    const open = () =>
      (opening ??= covered ? openYard(loader.current!, canvasEl.parentElement!).then(uncover) : Promise.resolve());
    const giveUp = setTimeout(open, Math.max(0, LONGEST_WAIT - performance.now()));
    // A reload further down the page has no yard to open onto.
    if (trackEl.getBoundingClientRect().bottom < 0) uncover();

    (sceneModule ?? import('./buildingScene'))
      .then(({ createBuildingScene }) => {
        if (cancelled) return;
        let dirty = true;
        const scene = createBuildingScene(canvasEl, lite, () => (dirty = true));
        document.fonts
          .load(`800 100px ${getComputedStyle(document.documentElement).getPropertyValue('--font-display')}`)
          .then(() => {
            if (cancelled) return;
            scene.fontReady();
            dirty = true;
          });
        const header = document.querySelector('header');
        const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
        let current = -1;
        let frame = 0;
        let shown = false;

        const resize = new ResizeObserver(() => {
          scene.resize(stageEl.clientWidth, stageEl.clientHeight);
          dirty = true;
        });
        resize.observe(stageEl);
        const onMove = (e: PointerEvent) => {
          mouse.tx = (e.clientX / innerWidth) * 2 - 1;
          mouse.ty = (e.clientY / innerHeight) * 2 - 1;
        };
        if (!lite) addEventListener('pointermove', onMove);

        const tick = () => {
          frame = requestAnimationFrame(tick);
          // The loading screen opens onto the yard, so hold the page at the top until it has.
          if (covered && scrollY) scrollTo({ top: 0, behavior: 'instant' });
          const rect = trackEl.getBoundingClientRect();
          if (rect.bottom < 0) return;
          const target = toScene(clamp01(-rect.top / (rect.height - stageEl.clientHeight)));
          let next = current < 0 ? target : current + (target - current) * 0.12;
          if (Math.abs(target - next) < 0.0002) next = target;
          if (scene.warm()) dirty = true;
          const dx = (mouse.tx - mouse.x) * 0.06;
          const dy = (mouse.ty - mouse.y) * 0.06;
          if (next === current && !dirty && Math.abs(dx) + Math.abs(dy) < 0.0004) return;

          current = next;
          dirty = false;
          mouse.x += dx;
          mouse.y += dy;
          const drawn = scene.draw(
            current,
            mouse.x,
            mouse.y,
            Math.max(0, (header?.offsetHeight ?? 0) + rect.top), // what the site header still covers
          );
          if (!drawn) return;
          const { mist, pins } = drawn;
          if (!shown) {
            shown = true;
            canvasEl.style.opacity = '1';
            open()
              .then(() => {
                dirty = true;
                if (!cancelled) return scene.buildRest();
              })
              .catch((e) => console.warn('Building scene failed:', e));
          }
          whiteEl.style.opacity = String(
            Math.max(mist, Math.min(clamp01((current - 0.89) / 0.02), clamp01((0.922 - current) / 0.007))),
          );
          const active = covered ? -1 : captionAt(current); // the yard is seen first, then the words
          captions.forEach((el, i) => (el.dataset.on = String(i === active)));
          if (active === CALLOUT_CAPTION && pins.length) {
            const box = stageEl.getBoundingClientRect();
            callouts.forEach((el, i) => {
              const b = el.getBoundingClientRect();
              const [x, y] = pins[i];
              const from = [b.right - box.left + 12, b.top - box.top + b.height / 2];
              lines[i]
                .querySelector('path')!
                .setAttribute('d', `M${from[0]} ${from[1]}H${(from[0] + x) / 2}L${x} ${y}`);
              const dot = lines[i].querySelector('circle')!;
              dot.setAttribute('cx', String(x));
              dot.setAttribute('cy', String(y));
            });
          }
        };
        tick();

        cleanup = () => {
          cancelAnimationFrame(frame);
          resize.disconnect();
          removeEventListener('pointermove', onMove);
          scene.dispose();
        };
      })
      .catch((e) => {
        console.warn('3D hero unavailable, showing the still image:', e);
        if (cancelled) return;
        setIsStatic(true);
        open();
      });

    return () => {
      cancelled = true;
      clearTimeout(giveUp);
      cleanup();
    };
  }, []);

  return (
    <>
      {loading && <YardLoader ref={loader} />}
      <section
        ref={track}
        className={cn('relative bg-[#8f8078] -mt-20', !isStatic && 'h-[850vh] md:h-[1050vh] motion-reduce:h-auto')}
      >
        {/* Where the last caption arrives: the site header comes back here */}
        <div
          data-story-end
          className={cn('absolute', isStatic ? 'top-full' : 'top-[calc((100%-100svh)*0.905)] motion-reduce:top-full')}
        />
        {/* Runs under the site header, which slides away while the hero scrolls */}
        <div ref={stage} className="sticky top-0 h-svh min-h-[560px] overflow-hidden">
          <picture>
            <source media="(max-width: 767px)" srcSet="/images/hero/store-mobile.webp" />
            <img
              src="/images/hero/store.webp"
              alt="Thirupathi Steels yard in Salem, stacked with tied bundles of TMT bars"
              width={1920}
              height={1080}
              fetchPriority="high"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </picture>
          <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full opacity-0" />
          <div ref={white} className="absolute inset-0 bg-[#eef1f3] opacity-0" />

          <div
            data-on="true"
            className={cn(
              FADE,
              'inset-0 text-white bg-gradient-to-b from-[#0c1316]/90 via-[#0c1316]/50 via-45% to-transparent to-70% lg:bg-gradient-to-r lg:from-[#0c1316]/90 lg:via-[#0c1316]/60 lg:via-35% lg:to-65%',
            )}
          >
            <div className="px-5 pt-[104px] lg:px-0 lg:pt-20 lg:pl-[6vw] lg:h-full lg:w-[50vw] lg:max-w-3xl flex flex-col lg:justify-center">
              <h1 className={HEADLINE}>Quality TMT for a stronger tomorrow</h1>
              <p className="mt-4 md:mt-5 text-base md:text-lg leading-relaxed max-w-md text-pretty">
                Salem’s dependable stockist for high-tensile Fe&nbsp;550D TMT bars, with electronic weighbridge
                verification and live yard stock.
              </p>
              <Actions />
            </div>
          </div>

          <div data-on="false" className={cn(LINE, 'from-brand-800/95 text-white')}>
            <h2 className={cn(LINE_TEXT, 'lg:sr-only')}>Bundled and on its way</h2>
          </div>

          {/* Close-up: what the bar is, pinned to the bar on large screens */}
          <div data-on="false" className={cn(FADE, 'inset-0 text-white pointer-events-none')}>
            <svg aria-hidden="true" className="hidden lg:block absolute inset-0 w-full h-full">
              {CALLOUTS.map((c) => (
                <g key={c.value} data-line>
                  <path fill="none" stroke="#FFB000" strokeWidth="1.5" />
                  <circle r="5" fill="#FFB000" />
                </g>
              ))}
            </svg>
            <ul className="absolute inset-x-0 bottom-0 grid gap-4 p-5 pb-8 bg-accent-dark/90 sm:grid-cols-3 lg:static lg:block lg:p-0 lg:bg-transparent">
              {CALLOUTS.map((c) => (
                <li key={c.value} data-callout className={cn('lg:absolute lg:left-[6vw] lg:w-60', c.top)}>
                  <div className="text-2xl lg:text-3xl font-semibold tracking-tight leading-tight">{c.value}</div>
                  <div className="mt-1 text-base text-steel-200">{c.note}</div>
                </li>
              ))}
            </ul>
          </div>

          <div data-on="false" className={cn(LINE, 'from-accent/95 text-white')}>
            <h2 className={LINE_TEXT}>Our bars become your frame</h2>
          </div>
          <div data-on="false" className={cn(LINE, 'from-[#cdd1d4]/95 text-accent')}>
            <h2 className={LINE_TEXT}>Wrapped in concrete, for good</h2>
          </div>

          <div
            data-on="false"
            className={cn(
              FADE,
              TOP,
              'pt-[104px] from-[#e3e9ed]/95 text-accent lg:inset-x-auto lg:left-[6vw] lg:top-1/2 lg:-translate-y-1/2 lg:w-[44vw] lg:max-w-2xl lg:p-0',
            )}
          >
            <h2 className={HEADLINE}>Your building, on our steel</h2>
            <p className="mt-4 md:mt-5 text-base md:text-lg leading-relaxed max-w-md text-pretty">
              From our yard in Salem to the top floor. Tell us your sizes and we will load the truck.
            </p>
            <Actions />
          </div>
        </div>
      </section>
    </>
  );
}
