import React from 'react';
import { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { PageHero } from '@/components/ui/PageHero';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ProductCard } from '@/components/products/ProductCard';
import { CTASection } from '@/components/ui/CTASection';
import { Button } from '@/components/ui/Button';
import { SUPPORTED_PRODUCTS, ProductCatalogueItem } from '@/lib/constants/products';
import { getActiveDiameters } from '@/lib/db/content';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = constructMetadata({
  title: 'TMT Products — 8mm, 10mm, 12mm, 16mm, 20mm & 25mm Rebars',
  description:
    'Explore supported TMT rebar diameters (8mm to 25mm) available at Thirupathi Steels, Salem. Certified Fe 550D and Fe 500D high-ductility reinforcement steel.',
  canonicalUrl: '/tmt-products',
});

export default async function TmtProductsPage() {
  let productsList: ProductCatalogueItem[] = SUPPORTED_PRODUCTS;

  try {
    const dbDiameters = await getActiveDiameters();
    if (dbDiameters && dbDiameters.length > 0) {
      productsList = dbDiameters.map((d) => {
        const existingStatic = SUPPORTED_PRODUCTS.find((p) => p.diameterMm === d.diameter_mm);
        const grades = d.standard_grades
          ? d.standard_grades
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : ['Fe 550D', 'Fe 500D'];

        const apps = d.key_applications
          ? typeof d.key_applications === 'string'
            ? d.key_applications
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : d.key_applications
          : existingStatic?.keyApplications || ['Structural RCC framing', 'Load bearing elements'];

        return {
          id: d.id,
          diameterMm: d.diameter_mm,
          name: `${d.diameter_mm} mm TMT Rebars`,
          category: 'TMT Reinforcement Steel',
          standardGrades: grades,
          primaryUse: d.primary_use || existingStatic?.primaryUse || 'RCC Structural Framing',
          weightKgPerMeter: Number(d.weight_kg_per_meter),
          description:
            d.description ||
            existingStatic?.description ||
            `Standard ${d.diameter_mm} mm high-strength TMT rebar for residential and commercial construction.`,
          image: d.image || existingStatic?.image || '/images/products/rebar-bundle.jpg',
          keyApplications: apps,
        };
      });
    }
  } catch (err) {
    console.warn('Fallback to static products due to DB fetch error:', err);
  }

  return (
    <div className="flex flex-col min-h-screen">
      <PageHero
        title="TMT bars from 8 to 25 mm"
        description="Certified Fe 550D and Fe 500D reinforcement steel for homes, commercial buildings and infrastructure in Salem, Tamil Nadu."
        picture="ends"
      >
        <Button href="/live-stock" variant="secondary" size="lg">
          See live yard stock
        </Button>
      </PageHero>

      <Section background="white" className="lg:pt-40">
        <SectionHeading
          title="Pick your size"
          subtitle="The bars are drawn at one scale, so what you see is how they compare. Stock changes daily; check the live yard list before you book."
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {productsList.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </Section>

      <Section background="field">
        <SectionHeading
          title="Weights and tolerances"
          subtitle="As per BIS 1786 : 2008 for high-strength deformed steel bars."
        />
        <div className="overflow-x-auto -mx-5 px-5" tabIndex={0} role="region" aria-label="Weights and tolerances">
          <table className="w-full min-w-[720px] text-left text-lg">
            <thead className="text-base text-steel-700">
              <tr>
                {['Diameter', 'Nominal weight', 'Tolerance', 'Length', 'Used for'].map((h) => (
                  <th key={h} scope="col" className="pb-4 pr-6 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-steel-300">
              {productsList.map((prod) => (
                <tr key={prod.id}>
                  <th
                    scope="row"
                    className="py-5 pr-6 text-xl font-semibold leading-none whitespace-nowrap"
                  >
                    {prod.diameterMm} mm
                  </th>
                  <td className="py-5 pr-6 tabular-nums whitespace-nowrap">
                    {Number(prod.weightKgPerMeter).toFixed(3)} kg/m
                  </td>
                  <td className="py-5 pr-6 tabular-nums whitespace-nowrap">
                    {prod.diameterMm <= 10 ? '± 7%' : prod.diameterMm <= 16 ? '± 5%' : '± 3%'}
                  </td>
                  <td className="py-5 pr-6 whitespace-nowrap">12 metres</td>
                  <td className="py-5 text-steel-700">{prod.primaryUse}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <CTASection
        picture="tags"
        title="Need a size in bulk?"
        subtitle="Our Salem desk works out bundle counts, weights and freight for your site."
      />
    </div>
  );
}
