import React from 'react';
import Image from 'next/image';

export interface BrandCardProps {
  brand: {
    id: string;
    name: string;
    category: 'Primary Steel' | 'Secondary Steel';
    tagline?: string | null;
    description?: string | null;
    logo?: string | null;
    features?: string[] | string | null;
  };
}

export function BrandCard({ brand }: BrandCardProps) {
  const features = Array.isArray(brand.features)
    ? brand.features
    : (brand.features ?? '')
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean);

  return (
    <article className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14 items-center py-10 md:py-12">
      <div className="relative h-44 md:h-56 rounded-panel bg-field">
        {brand.logo && (
          <Image
            src={brand.logo}
            alt={`${brand.name} logo`}
            fill
            sizes="(max-width: 768px) 90vw, 480px"
            className="object-contain p-10 md:p-14 mix-blend-multiply"
          />
        )}
      </div>
      <div>
        <h3 className="text-2xl md:text-3xl">{brand.name}</h3>
        <p className="mt-1 font-semibold text-brand-700">
          {brand.category}
          {brand.tagline ? `. ${brand.tagline}` : ''}
        </p>
        <p className="mt-3 text-base md:text-lg leading-relaxed text-steel-700 max-w-xl text-pretty">
          {brand.description || 'Quality certified TMT reinforcement steel bars.'}
        </p>
        {features.length > 0 && <p className="mt-4 text-steel-700">{features.join(', ')}</p>}
      </div>
    </article>
  );
}
