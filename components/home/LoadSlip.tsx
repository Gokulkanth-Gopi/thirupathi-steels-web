'use client';

import React, { useState } from 'react';
import { MessageCircle, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BUSINESS_INFO } from '@/lib/constants/business';
import { useShopContact } from '@/components/layout/ShopContactContext';

const BAR_LENGTH = 12; // metres, the usual mill length
const MOST = 9999;
const kg = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: n < 100 ? 1 : 0 });

/** A weighbridge slip the visitor fills in: size and bars in, weight out, then on to WhatsApp for the price. */
export function LoadSlip({ sizes }: { sizes: { diameterMm: number; weightKgPerMeter: number }[] }) {
  const contact = useShopContact();
  const [mm, setMm] = useState(() => (sizes.some((s) => s.diameterMm === 12) ? 12 : sizes[0]?.diameterMm));
  const [bars, setBars] = useState('100');

  const size = sizes.find((s) => s.diameterMm === mm);
  if (!size) return null;
  const count = Math.min(MOST, Math.max(0, Math.floor(Number(bars) || 0)));
  const each = size.weightKgPerMeter * BAR_LENGTH;
  const total = each * count;
  const message = `Hello ${BUSINESS_INFO.name}, please send today's price for ${count} bars of ${mm} mm TMT (${BAR_LENGTH} m), about ${kg(total)} kg.`;
  const step = (by: number) => setBars(String(Math.min(MOST, Math.max(1, count + by))));
  const stepper =
    'grid place-items-center w-11 h-11 rounded-full bg-field hover:bg-accent hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-hazard';

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className="load-slip min-w-0 rounded-panel bg-white text-accent p-6 sm:p-10"
    >
      <h3 className="text-xl md:text-2xl">What will your load weigh?</h3>

      <fieldset className="mt-7">
        <legend className="text-steel-700">Bar size in mm</legend>
        <div className="mt-3 grid grid-cols-6 gap-1.5 sm:gap-2">
          {sizes.map((s) => (
            <label key={s.diameterMm} className="cursor-pointer">
              <input
                type="radio"
                name="slip-size"
                value={s.diameterMm}
                checked={s.diameterMm === mm}
                onChange={() => setMm(s.diameterMm)}
                className="peer sr-only"
              />
              <span className="grid place-items-center h-11 rounded-full bg-field text-base font-medium tabular-nums transition-colors hover:bg-steel-300 peer-checked:bg-hazard peer-focus-visible:ring-4 peer-focus-visible:ring-accent">
                {s.diameterMm}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex items-center justify-between gap-4">
        <label htmlFor="slip-bars" className="text-steel-700">
          Bars, {BAR_LENGTH} m each
        </label>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => step(-10)} aria-label="10 bars fewer" className={stepper}>
            <Minus aria-hidden="true" className="w-5 h-5" />
          </button>
          <input
            id="slip-bars"
            inputMode="numeric"
            value={bars}
            onChange={(e) => setBars(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onBlur={() => setBars(String(Math.max(1, count)))}
            className="w-16 h-11 rounded-full text-center text-lg font-medium tabular-nums bg-transparent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-hazard"
          />
          <button type="button" onClick={() => step(10)} aria-label="10 bars more" className={stepper}>
            <Plus aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
      </div>

      <output htmlFor="slip-bars" className="mt-7 block">
        <span className="block text-4xl md:text-5xl font-semibold tracking-tight leading-none tabular-nums whitespace-nowrap">
          {kg(total)} <span className="text-xl md:text-2xl font-normal text-steel-700">kg</span>
        </span>
        <span className="mt-2 block text-steel-700">
          {(total / 1000).toFixed(2)} tonnes, at {kg(each)} kg a bar
        </span>
      </output>

      <Button
        href={`https://wa.me/${contact.whatsapp.number}?text=${encodeURIComponent(message)}`}
        variant="secondary"
        size="md"
        className="mt-7 w-full"
      >
        <MessageCircle aria-hidden="true" className="w-5 h-5" />
        <span>Get today’s price for this</span>
      </Button>
      <p className="mt-4 text-sm text-steel-700 text-pretty">
        Worked out from standard bar weights. Your weighbridge slip shows the exact figure.
      </p>
    </form>
  );
}
