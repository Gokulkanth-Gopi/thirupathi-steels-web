import React from 'react';
import { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { Button } from '@/components/ui/Button';
import { Section } from '@/components/ui/Section';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ContactInfoCard } from '@/components/contact/ContactInfoCard';
import { ContactForm } from '@/components/contact/ContactForm';
import { BUSINESS_INFO } from '@/lib/constants/business';

export const metadata: Metadata = constructMetadata({
  title: 'Contact Salem Yard — Thirupathi Steels Office & Weighbridge',
  description:
    'Contact Thirupathi Steels yard office in Salem, Tamil Nadu: T.S. No: 153/3-A, Chennai Bye Pass Road, Seelanaickenpatti. Phone: 90034 61089 / 95973 90271. GSTIN: 33AAHFT1872C1ZF.',
  canonicalUrl: '/contact',
});

export default function ContactPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <Section background="field" className="pt-14 md:pt-20">
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-20 items-start">
          <div>
            <h1 className="text-4xl md:text-5xl text-balance">
              Talk to the yard
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-steel-700 max-w-lg text-pretty">
              Today’s prices, freight across Western Tamil Nadu, or directions to the weighbridge.
            </p>
            <ContactInfoCard />
          </div>
          <ContactForm />
        </div>
      </Section>

      <Section background="white">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <SectionHeading
            title="Find us in Salem"
            subtitle="On the Chennai Bye Pass Road near the Seelanaickenpatti junction, with easy entry for trailers."
            className="mb-0 md:mb-0"
          />
          <div className="flex flex-wrap gap-3">
            <Button href={BUSINESS_INFO.map.directions} variant="secondary" size="md">
              Get directions
            </Button>
            <Button href={BUSINESS_INFO.map.listing} variant="outline" size="md">
              Open in Google Maps
            </Button>
          </div>
        </div>
        <div className="relative w-full h-[440px] rounded-panel overflow-hidden bg-field">
          <iframe
            title="Thirupathi Steels yard location on Google Maps"
            src={BUSINESS_INFO.map.embed}
            className="absolute inset-0 w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </Section>
    </div>
  );
}
