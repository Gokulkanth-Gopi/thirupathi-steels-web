import React from 'react';
import Link from 'next/link';
import { BUSINESS_INFO } from '@/lib/constants/business';
import { useShopContact } from '@/components/layout/ShopContactContext';

const LINKS = [
  { label: 'TMT products', href: '/tmt-products' },
  { label: 'Live yard stock', href: '/live-stock' },
  { label: 'Approved brands', href: '/brands' },
  { label: 'Yard gallery', href: '/gallery' },
  { label: 'About us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export function Footer() {
  const { legalName, tagline } = BUSINESS_INFO;
  const { address, phones, hours, whatsapp, gstin } = useShopContact();
  const link = 'underline-offset-4 hover:underline decoration-hazard decoration-2';
  return (
    <footer className="bg-accent text-steel-200">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-16 pb-36 2xl:pb-10">
        <p className="font-semibold tracking-tight leading-tight text-white text-2xl md:text-3xl max-w-xl text-balance">
          {tagline}
        </p>

        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <address className="not-italic leading-relaxed lg:col-span-2 max-w-sm">
            <strong className="block text-white font-semibold">Salem yard</strong>
            {address}
            <span className="block mt-4 whitespace-pre-line">{hours.join('\n')}</span>
          </address>

          <ul className="space-y-2">
            {phones.map((p) => (
              <li key={p.tel}>
                <a href={`tel:${p.tel}`} className="text-white text-lg font-semibold tabular-nums hover:text-hazard">
                  {p.display}
                </a>
              </li>
            ))}
            <li>
              <a href={whatsapp.link} target="_blank" rel="noopener noreferrer" className={link}>
                WhatsApp chat
              </a>
            </li>
          </ul>

          <ul className="space-y-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={link}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-16 flex flex-col sm:flex-row sm:justify-between gap-2 text-sm text-steel-400">
          <p>
            © {new Date().getFullYear()} {legalName}. All rights reserved.
          </p>
          <p>GSTIN {gstin}</p>
        </div>
      </div>
    </footer>
  );
}
