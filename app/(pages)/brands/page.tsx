import React from 'react';
import { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { PageHero } from '@/components/ui/PageHero';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { BrandCard } from '@/components/brands/BrandCard';
import { CTASection } from '@/components/ui/CTASection';
import { APPROVED_BRANDS } from '@/lib/constants/brands';
import { getActiveBrands } from '@/lib/db/content';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = constructMetadata({
  title: 'Approved Brands — Tata Tiscon, Suryadev, Agni, SSI & JPR',
  description:
    'Authorized TMT steel brands distributed by Thirupathi Steels, Salem: TATA TISCON, SURYADEV, AGNI, SSI TMT, and JPR. 100% genuine rebars with mill test certificates.',
  canonicalUrl: '/brands',
});

export default async function BrandsPage() {
  let brandsList: any[] = APPROVED_BRANDS;
  try {
    const dbBrands = await getActiveBrands();
    if (dbBrands && dbBrands.length > 0) {
      brandsList = dbBrands;
    }
  } catch (err) {
    console.warn('Fallback to static approved brands:', err);
  }
  return (
    <div className="flex flex-col min-h-screen">
      <PageHero
        title="Approved TMT steel brands"
        description="India’s foremost primary and certified secondary producers, supplied in Salem with full quality traceability."
        picture="cross"
      />

      <Section background="white">
        <div className="-my-10 md:-my-12">
          {brandsList.map((brand) => (
            <BrandCard key={brand.id} brand={brand} />
          ))}
        </div>
      </Section>

      <Section background="teal">
        <SectionHeading
          title="Primary or secondary steel?"
          subtitle="Both meet BIS 1786 : 2008. The difference is how the steel is made, and where it earns its price."
        />
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
          <div>
            <h3 className="text-xl">Primary steel, such as Tata Tiscon</h3>
            <p className="mt-4 text-lg leading-relaxed text-brand-50/85">
              Made in blast furnaces from virgin iron ore. Very low sulphur and phosphorus give it supreme ductility and
              high energy absorption in an earthquake.
            </p>
            <p className="mt-4 text-lg leading-relaxed">
              Choose Fe 550D Super Ductile for multi-storey towers, bridges and basements.
            </p>
          </div>
          <div>
            <h3 className="text-xl">Secondary steel, such as Suryadev or Agni</h3>
            <p className="mt-4 text-lg leading-relaxed text-brand-50/85">
              Made in induction furnaces with advanced thermo-mechanical treatment. Highly cost-effective, and it meets
              the same strict BIS yield strength criteria.
            </p>
            <p className="mt-4 text-lg leading-relaxed">
              Choose Fe 550D or Fe 500D for independent houses, villas, boundary walls and commercial RCC.
            </p>
          </div>
        </div>
      </Section>

      <CTASection
        picture="shed"
        title="Compare brands at today’s price"
        subtitle="Ask our Salem desk for brand-wise prices and freight estimates."
      />
    </div>
  );
}
