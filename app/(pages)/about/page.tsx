import React from 'react';
import { Metadata } from 'next';
import Image from 'next/image';
import { constructMetadata } from '@/lib/seo';
import { PageHero } from '@/components/ui/PageHero';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { CTASection } from '@/components/ui/CTASection';
import { BUSINESS_INFO } from '@/lib/constants/business';

export const metadata: Metadata = constructMetadata({
  title: 'About Thirupathi Steels — Established in 2011 | Salem, Tamil Nadu',
  description:
    'Established in 2011, Thirupathi Steels is Salem’s trusted TMT steel retailer and stockist, supplying quality primary and secondary TMT rebars for durable civil construction.',
  canonicalUrl: '/about',
});

export default function AboutPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <PageHero
        title="Dependable steel for stronger foundations"
        description="Supplying builders, contractors and engineers across Salem and Western Tamil Nadu since 2011."
        tone="teal"
        picture="cage"
      />

      <Section background="white">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-20 items-center">
          <div className="relative aspect-[4/3] rounded-panel overflow-hidden">
            <Image
              src="/images/home/steel-yard-hero.jpg"
              alt="The entrance of the Thirupathi Steels yard in Salem, with delivery trucks parked outside"
              fill
              sizes="(max-width: 1024px) 100vw, 600px"
              className="object-cover"
            />
          </div>
          <div>
            <h2 className="text-3xl md:text-4xl text-balance">
              A trusted steel partner in Salem since {BUSINESS_INFO.establishedYear}
            </h2>
            <div className="mt-6 space-y-5 text-lg leading-relaxed text-steel-700">
              <p>
                Thirupathi Steels has built its name on reliability, transparency and product quality. Over 15 years we
                have grown into a dedicated stockist of leading primary and secondary TMT brands.
              </p>
              <p>
                Our yard on the Chennai Bye Pass Road in Seelanaickenpatti has its own computerised weighbridge, and
                handles rebar so that the ribs stay sharp and the weight you pay for is the weight you get.
              </p>
            </div>
          </div>
        </div>
      </Section>

      <Section background="field">
        <div className="grid gap-16 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className="text-3xl md:text-4xl">Our mission</h2>
            <p className="mt-3 text-lg leading-relaxed text-pretty">
              To supply superior TMT steel with absolute weight accuracy, genuine test certificates and prompt dispatch,
              so builders in Salem and Western Tamil Nadu can build safe, lasting structures.
            </p>
          </div>
          <div>
            <h2 className="text-3xl md:text-4xl">Our vision</h2>
            <p className="mt-3 text-lg leading-relaxed text-pretty">
              To be the most respected and transparent TMT steel distributor in Tamil Nadu, known for real-time stock,
              ethical trading and lasting customer partnerships.
            </p>
          </div>
        </div>
      </Section>

      <Section background="white">
        <SectionHeading title="What we promise" />
        <dl className="grid gap-12 md:grid-cols-3">
          {[
            [
              'Certified grades',
              'Every bar conforms to BIS 1786 for Fe 500D and Fe 550D, for yield strength, ductility and earthquake resistance.',
            ],
            [
              'Careful storage',
              'Bundles sit under cover on raised timber and concrete sleepers, away from ground moisture and rust.',
            ],
            ['Honest advice', 'Experienced staff help with bar bending schedules, sizes and clear pricing.'],
          ].map(([title, text]) => (
            <div key={title}>
              <dt className="text-lg font-semibold">{title}</dt>
              <dd className="mt-3 text-lg leading-relaxed text-steel-700">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <CTASection
        title="Visit the yard or ask online"
        subtitle="Consultants, contractors and home builders are welcome to inspect the stock and verify the material."
      />
    </div>
  );
}
