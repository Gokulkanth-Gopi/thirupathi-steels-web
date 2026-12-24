import React from 'react';
import Link from 'next/link';
import { SteelBar } from './SteelBar';

/** Every diameter side by side at one true scale. */
export function SizeLineup({ products }: { products: { id: string; diameterMm: number; weightKgPerMeter: number }[] }) {
  return (
    <ul className="grid gap-1" style={{ gridTemplateColumns: `repeat(${products.length}, minmax(0, 1fr))` }}>
      {products.map((p) => (
        <li key={p.id}>
          <Link
            href={`/tmt-products#size-${p.diameterMm}`}
            className="group flex flex-col items-center rounded-2xl focus-visible:outline-offset-4"
          >
            <span className="h-[300px] md:h-[520px] w-full overflow-hidden flex justify-center">
              <SteelBar
                mm={p.diameterMm}
                className="h-[115%] transition-transform duration-700 ease-out group-hover:-translate-y-8"
              />
            </span>
            <span className="mt-5 font-semibold tracking-tight leading-none text-2xl md:text-3xl tabular-nums">
              {p.diameterMm}
              <span className="block text-center text-base font-normal lg:inline"> mm</span>
            </span>
            <span className="hidden md:block mt-2 opacity-75 tabular-nums text-center">
              {Number(p.weightKgPerMeter).toFixed(3)} kg/m
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
