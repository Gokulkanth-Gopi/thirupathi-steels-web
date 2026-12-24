import React from 'react';
import { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { PageHero } from '@/components/ui/PageHero';
import { Section } from '@/components/ui/Section';
import { GalleryGrid, GalleryItem } from '@/components/gallery/GalleryGrid';
import { CTASection } from '@/components/ui/CTASection';
import { getActiveGalleryImages } from '@/lib/db/content';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = constructMetadata({
  title: 'Stockyard & Logistics Gallery — Thirupathi Steels Salem',
  description:
    'Visual inspection of Thirupathi Steels Salem yard infrastructure, certified TMT rebar bundles, crane unloading bays, and delivery transit fleet.',
  canonicalUrl: '/gallery',
});

// Photographs of the yard itself; replaced by whatever is published in the admin gallery.
const STATIC_FALLBACK_IMAGES: GalleryItem[] = [
  {
    id: 'gal-yard-gate',
    title: 'Look for this gate',
    category: 'Yard',
    image: '/images/gallery/yard-gate.jpg',
    description: 'On the Chennai Bye Pass Road in Seelanaickenpatti. You will see the long blue sign from the road.',
  },
  {
    id: 'gal-yard-shed-front',
    title: 'Bundles at the front of the shed',
    category: 'Stock',
    image: '/images/gallery/yard-shed-front.jpg',
    description: 'Folded TMT bundles, sorted by size and kept apart by steel posts.',
  },
  {
    id: 'gal-yard-loops',
    title: 'Every bundle keeps its mill tag',
    category: 'Stock',
    image: '/images/gallery/yard-agni-loops.jpg',
    description: 'The tag shows the grade, so you can check it before loading.',
  },
  {
    id: 'gal-yard-inside',
    title: 'Inside the shed',
    category: 'Yard',
    image: '/images/gallery/yard-inside.jpg',
    description: 'The bars lie full length under a roof, away from the rain.',
  },
  {
    id: 'gal-yard-ssi',
    title: 'SSI TMT bundles',
    category: 'Stock',
    image: '/images/gallery/yard-ssi-loops.jpg',
    description: 'Stacked in the covered bay with their purple mill tags.',
  },
  {
    id: 'gal-yard-cover-blocks',
    title: 'Cover blocks',
    category: 'Stock',
    image: '/images/gallery/yard-cover-blocks.jpg',
    description: 'Boxes of Agnis cover blocks, kept beside the steel.',
  },
  {
    id: 'gal-yard-trucks',
    title: 'Our delivery trucks',
    category: 'Yard',
    image: '/images/home/steel-yard-hero.jpg',
    description: 'Dressed for a festival outside the yard.',
  },
];

export default async function GalleryPage() {
  let galleryItems = STATIC_FALLBACK_IMAGES;

  try {
    const dbImages = await getActiveGalleryImages();
    if (dbImages && dbImages.length > 0) {
      galleryItems = dbImages.map((img) => ({
        id: img.id,
        title: img.title,
        category: img.category,
        image: img.image_url,
        description: img.description || '',
      }));
    }
  } catch (err) {
    console.warn('Fallback to static gallery images due to DB fetch error:', err);
  }

  return (
    <div className="flex flex-col min-h-screen">
      <PageHero
        title="Inside the Salem yard"
        description="The storage bays, the bundles and the trucks that carry them across Tamil Nadu."
        picture="cage"
      />

      <Section background="white">
        <GalleryGrid items={galleryItems} />
      </Section>

      <CTASection
        picture="shed"
        title="Come and see the steel"
        subtitle="Builders, contractors and engineers are welcome at our Seelanaickenpatti yard to check bundles and weighment in person."
      />
    </div>
  );
}
