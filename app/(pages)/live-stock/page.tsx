import React from 'react';
import { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { PageHero } from '@/components/ui/PageHero';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Section } from '@/components/ui/Section';
import { LiveStockBoard } from '@/components/stock/LiveStockBoard';
import { CTASection } from '@/components/ui/CTASection';

export const metadata: Metadata = constructMetadata({
  title: 'Live Yard Stock Terminal — Real-Time TMT Inventory in Salem',
  description:
    'Monitor real-time physical TMT steel inventory at Thirupathi Steels Salem yard. Track active kilogram and metric tonnage, bar diameters, and certified lot availability.',
  canonicalUrl: '/live-stock',
});

export const dynamic = 'force-dynamic';

export default function LiveStockPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <PageHero
        title="Live yard stock"
        description="What is physically in our Salem yard before you book. Every lot matches a weighbridge receipt and a manufacturer batch test record."
        tone="amber"
        picture="loop"
      />

      <Section background="field">
        <LiveStockBoard />
      </Section>

      <Section background="white">
        <SectionHeading title="Why you can trust the numbers" />
        <dl className="grid gap-12 md:grid-cols-3">
          {[
            [
              'Weighed on site',
              'Tonnage is updated when a consignment clears our Salem weighbridge, so it reflects real availability.',
            ],
            [
              'Backed by paper',
              'Major consignments carry supplier invoices and heat-specific chemical and physical test reports.',
            ],
            [
              'Loaded direct',
              'Once you confirm, material goes straight from available stock onto the transport trailer.',
            ],
          ].map(([title, text]) => (
            <div key={title}>
              <dt className="text-lg font-semibold">{title}</dt>
              <dd className="mt-3 text-lg leading-relaxed text-steel-700">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <CTASection
        picture="shed"
        title="Found what you need?"
        subtitle="Call the Salem dispatch desk to lock in today’s tonnage and schedule loading."
      />
    </div>
  );
}
