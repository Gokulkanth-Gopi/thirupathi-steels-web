import React from 'react';
import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { constructMetadata } from '@/lib/seo';
import { Section } from '@/components/ui/Section';
import { Button } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { CTASection } from '@/components/ui/CTASection';
import { SizeLineup } from '@/components/products/SizeLineup';
import { BuildingHero } from '@/components/home/BuildingHero';
import { LoadSlip } from '@/components/home/LoadSlip';
import { RodTrail } from '@/components/home/RodTrail';
import { LiveStockBoard } from '@/components/stock/LiveStockBoard';
import { BUSINESS_INFO } from '@/lib/constants/business';
import { SUPPORTED_PRODUCTS } from '@/lib/constants/products';
import { APPROVED_BRANDS } from '@/lib/constants/brands';
import { getActiveBrands, getActiveDiameters } from '@/lib/db/content';

export const metadata: Metadata = constructMetadata({
  title: 'Thirupathi Steels — Quality TMT for a Stronger Tomorrow | Salem Stockist',
  description:
    'Thirupathi Steels is Salem’s trusted TMT steel stockist since 2011. Authorized distributor for TATA TISCON, SURYADEV, AGNI, SSI & JPR with verified live yard stock tracking.',
  canonicalUrl: '/',
});

const TRUST = [
  [
    'Zero weight discrepancies',
    'Our own electronic weighbridge in Salem. You get exact tare and gross weight slips with every vehicle.',
  ],
  [
    'Mill test certificates',
    'Batch-wise chemical and mechanical test reports from Tata Tiscon, Suryadev, Agni and SSI come with the invoice.',
  ],
  ['Dependable since 2011', 'More than 15 years of supply to engineers, contractors and home builders across Salem.'],
];

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let brandsList: any[] = APPROVED_BRANDS;
  let products: any[] = SUPPORTED_PRODUCTS;

  try {
    const dbBrands = await getActiveBrands();
    if (dbBrands && dbBrands.length > 0) {
      brandsList = dbBrands;
    }
  } catch (e) {
    console.warn('Fallback to static brands on homepage:', e);
  }

  try {
    const dbDiameters = await getActiveDiameters();
    if (dbDiameters && dbDiameters.length > 0) {
      products = dbDiameters.map((d) => {
        const existingStatic = SUPPORTED_PRODUCTS.find((p) => p.diameterMm === d.diameter_mm);
        return {
          id: d.id,
          diameterMm: d.diameter_mm,
          name: `${d.diameter_mm} mm TMT Rebars`,
          category: 'TMT Reinforcement Steel',
          standardGrades: d.standard_grades
            ? d.standard_grades.split(',').map((s) => s.trim())
            : ['Fe 550D', 'Fe 500D'],
          primaryUse: d.primary_use || existingStatic?.primaryUse || 'RCC Structural Framing',
          weightKgPerMeter: Number(d.weight_kg_per_meter),
          description:
            d.description || existingStatic?.description || `Standard ${d.diameter_mm} mm high-strength TMT rebar.`,
          image: d.image || existingStatic?.image || '/images/products/rebar-bundle.jpg',
          keyApplications: d.key_applications
            ? typeof d.key_applications === 'string'
              ? d.key_applications.split(',').map((s) => s.trim())
              : d.key_applications
            : existingStatic?.keyApplications || ['Structural RCC framing'],
        };
      });
    }
  } catch (e) {
    console.warn('Fallback to static products on homepage:', e);
  }

  return (
    <div className="flex flex-col">
      <BuildingHero />

      <RodTrail>
        <div className="bg-white text-accent">
          <dl className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-20 md:pt-28 pb-4 grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-12">
            {BUSINESS_INFO.stats.slice(0, 3).map((stat) => (
              <div key={stat.label} className="flex flex-col-reverse justify-end last:col-span-2 md:last:col-span-1">
                <dt className="mt-2 text-base leading-snug text-steel-700">{stat.label}</dt>
                <dd className="text-3xl md:text-4xl font-semibold tracking-tight leading-none whitespace-nowrap">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <Section background="white">
          <SectionHeading
            title="Approved steel producers"
            subtitle="We buy direct from primary and secondary TMT manufacturers, so every bar carries its own mill test certificate."
          />
          <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-10 gap-y-12 items-center">
            {brandsList.map((b) => (
              <li key={b.id}>
                <Link
                  href="/brands"
                  className="block relative h-20 md:h-24 transition-transform duration-300 hover:scale-105"
                >
                  {b.logo ? (
                    <Image
                      src={b.logo}
                      alt={b.name}
                      fill
                      sizes="(max-width: 768px) 45vw, 200px"
                      className="object-contain"
                    />
                  ) : (
                    <span className="text-xl font-semibold">{b.name}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section background="field">
          <SectionHeading
            title="What is in the yard right now"
            subtitle="Check stock before you book. Every entry is a physical lot in our Salem bays."
          />
          <LiveStockBoard />
        </Section>

        <Section background="white" className="pb-0 md:pb-0">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 md:mb-16">
            <SectionHeading
              title="Six sizes, one true scale"
              subtitle="From 8 mm ties to 25 mm column bars, all certified Fe 550D and Fe 500D."
              className="mb-0 md:mb-0"
            />
            <Button href="/tmt-products" variant="secondary" size="lg" className="self-start lg:self-auto">
              See all products
            </Button>
          </div>
          <SizeLineup products={products} />
        </Section>
      </RodTrail>

      <Section background="field">
        <SectionHeading title="Weighed, certified, delivered" />
        <div className="grid gap-6 lg:grid-cols-2">
          <LoadSlip sizes={products} />
          <div className="relative aspect-[4/3] lg:aspect-auto rounded-panel bg-white">
            <Image
              src="/images/steel/yard-scale.webp"
              alt="The weighing scale in the Thirupathi Steels yard, with its steel platform on top"
              fill
              sizes="(max-width: 1024px) 90vw, 600px"
              quality={88}
              className="object-contain p-6 md:p-10"
            />
          </div>
        </div>
        <dl className="mt-12 grid gap-x-12 gap-y-8 md:grid-cols-3">
          {TRUST.map(([title, text]) => (
            <div key={title}>
              <dt className="text-lg font-semibold">{title}</dt>
              <dd className="mt-1.5 leading-relaxed text-steel-700 text-pretty">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <CTASection />
    </div>
  );
}
