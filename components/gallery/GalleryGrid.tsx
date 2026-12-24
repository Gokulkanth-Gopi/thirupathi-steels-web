import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  image: string;
  description: string;
}

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  if (!items || items.length === 0) {
    return (
      <div className="py-20 text-center bg-field rounded-panel">
        <p className="text-lg font-semibold">No photographs to show yet.</p>
        <p className="mt-1 text-steel-700">Please check back soon.</p>
      </div>
    );
  }

  // a wide picture, then pairs
  return (
    <div className="grid gap-x-8 gap-y-14 md:grid-cols-2">
      {items.map((item, i) => {
        const wide = i % 3 === 0;
        return (
          <figure key={item.id} className={cn(wide && 'md:col-span-2')}>
            <div
              className={cn('relative overflow-hidden rounded-panel bg-field aspect-[4/3]', wide && 'md:aspect-video')}
            >
              <Image
                src={item.image}
                alt={item.title}
                fill
                sizes={wide ? '(max-width: 1280px) 100vw, 1216px' : '(max-width: 768px) 100vw, 600px'}
                className="object-cover"
              />
            </div>
            <figcaption className="mt-5 max-w-xl">
              <h3 className="text-xl">{item.title}</h3>
              <p className="mt-2 leading-relaxed text-steel-700">{item.description}</p>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
