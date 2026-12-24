'use client';

import React from 'react';
import { useShopContact } from '@/components/layout/ShopContactContext';

export function ContactInfoCard() {
  const { phones, address, hours, gstin } = useShopContact();
  return (
    <div className="mt-10 space-y-9 text-lg leading-relaxed">
      <p>
        {phones.map((p) => (
          <a
            key={p.tel}
            href={`tel:${p.tel}`}
            className="block w-fit text-2xl md:text-3xl font-semibold tracking-tight leading-snug tabular-nums hover:text-brand-600"
          >
            {p.display}
          </a>
        ))}
      </p>
      <address className="not-italic max-w-sm">
        <strong className="block font-semibold">Stockyard and office</strong>
        {address}
      </address>
      <p>
        <strong className="block font-semibold">Weighbridge hours</strong>
        {hours.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </p>
      <p className="text-base text-steel-700">GSTIN {gstin}</p>
    </div>
  );
}
