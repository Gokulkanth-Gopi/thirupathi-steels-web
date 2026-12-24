import React from 'react';
import Link from 'next/link';
import { SteelBar } from './SteelBar';

export interface ProductCardProps {
  product: {
    id: string;
    diameterMm: number;
    name: string;
    standardGrades?: string[] | string;
    primaryUse: string;
    weightKgPerMeter: number;
    description: string;
    keyApplications?: string[] | string;
  };
}

const list = (v?: string[] | string) =>
  Array.isArray(v)
    ? v
    : (v ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

export function ProductCard({ product }: ProductCardProps) {
  const grades = list(product.standardGrades);
  return (
    <article
      id={`size-${product.diameterMm}`}
      className="group relative overflow-hidden rounded-panel bg-field p-7 sm:p-8 pr-32 sm:pr-36 min-h-[380px] flex flex-col scroll-mt-28"
    >
      <h3 className="leading-none">
        <span className="block text-3xl tabular-nums">
          {product.diameterMm}
          <span className="text-xl font-normal"> mm</span>
        </span>
        <span className="sr-only">{product.name}</span>
      </h3>
      <p className="mt-3 font-semibold tabular-nums">
        {Number(product.weightKgPerMeter).toFixed(3)} kg per metre
        <span className="block font-normal text-steel-700">
          {(grades.length ? grades : ['Fe 550D', 'Fe 500D']).join(', ')}
        </span>
      </p>
      <p className="mt-5 leading-relaxed text-steel-700">{product.description}</p>
      <p className="mt-4 text-steel-700">{list(product.keyApplications).slice(0, 3).join(', ')}</p>
      <Link
        href="/live-stock"
        className="mt-auto pt-6 self-start font-semibold underline underline-offset-4 decoration-2 decoration-hazard hover:decoration-accent"
      >
        Check yard stock<span className="sr-only"> for {product.diameterMm} mm</span>
      </Link>
      <div className="absolute inset-y-0 right-0 w-28 sm:w-32 flex justify-center pointer-events-none">
        <SteelBar
          mm={product.diameterMm}
          className="h-[125%] -mt-6 transition-transform duration-700 ease-out group-hover:-translate-y-5"
        />
      </div>
    </article>
  );
}
