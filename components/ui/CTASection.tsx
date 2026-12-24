'use client';

import React from 'react';
import Image from 'next/image';
import { useShopContact } from '@/components/layout/ShopContactContext';
import { Button } from './Button';
import { MessageCircle } from 'lucide-react';

const PICTURES = {
  gate: ['/images/gallery/yard-gate.jpg', 'The yard gate on Chennai Bye Pass Road, under the long blue SSI sign'],
  shed: ['/images/gallery/yard-shed-front.jpg', 'Tagged TMT bundles stacked at the front of the shed'],
  tags: ['/images/gallery/yard-agni-loops.jpg', 'TMT bundles in the yard, each with its yellow 550D mill tag'],
} as const;

export interface CTASectionProps {
  title?: string;
  subtitle?: string;
  picture?: keyof typeof PICTURES;
}

/** Closing section: the yard itself on one side, the number to ring on the other. */
export function CTASection({
  title = 'Ready to order steel for your project?',
  subtitle = 'Talk to our Salem yard desk for transparent weight slips, authentic mill test certificates and prompt site delivery.',
  picture = 'gate',
}: CTASectionProps) {
  const contact = useShopContact();
  const [src, alt] = PICTURES[picture];
  return (
    <section className="bg-hazard text-accent">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-16 md:py-20 grid gap-10 lg:grid-cols-2 lg:gap-20 items-center">
        <div>
          <h2 className="text-3xl md:text-4xl text-balance">{title}</h2>
          <p className="mt-3 text-base md:text-lg leading-relaxed max-w-md text-pretty">{subtitle}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button href={contact.whatsapp.link} variant="secondary" size="md">
              <MessageCircle aria-hidden="true" className="w-4 h-4" />
              <span>WhatsApp us</span>
            </Button>
            <div className="flex gap-x-6">
              {contact.phones.map((p) => (
                <a
                  key={p.tel}
                  href={`tel:${p.tel}`}
                  className="py-2 font-semibold tabular-nums whitespace-nowrap underline-offset-4 decoration-2 hover:underline"
                >
                  {p.display.replace('+91 ', '')}
                </a>
              ))}
            </div>
          </div>
          <p className="mt-4 text-sm">{contact.hours[0]}</p>
        </div>
        <div className="relative aspect-[3/2] rounded-panel overflow-hidden">
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(max-width: 1024px) 100vw, 600px"
            quality={88}
            className="settle-in object-cover"
          />
        </div>
      </div>
    </section>
  );
}
