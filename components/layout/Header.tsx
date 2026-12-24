'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { useShopContact } from '@/components/layout/ShopContactContext';
import { MessageCircle, Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'TMT products', href: '/tmt-products' },
  { label: 'Live stock', href: '/live-stock' },
  { label: 'Brands', href: '/brands' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export function Header() {
  const contact = useShopContact();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // On the homepage the bar stays away while the story plays, then returns for the rest of the page.
  const [returned, setReturned] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const end = document.querySelector('[data-story-end]');
    const check = () => setReturned(!!end && end.getBoundingClientRect().top <= 0);
    check();
    if (!end) return;
    addEventListener('scroll', check, { passive: true });
    addEventListener('resize', check);
    return () => {
      removeEventListener('scroll', check);
      removeEventListener('resize', check);
    };
  }, [pathname]);

  const isActive = (href: string) => pathname === href || (href === '/tmt-products' && pathname === '/products');
  // the homepage opens on the yard at dusk, so the bar has no ground of its own there
  const clear = pathname === '/' && !open && !returned;

  return (
    <div className="relative z-50 h-20">
      <header
        className={cn(
          'w-full',
          returned ? 'fixed inset-x-0 top-0 header-return' : 'relative',
          clear ? 'text-white' : 'text-accent bg-white',
        )}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-3 sm:gap-6">
          <Link href="/" className="flex items-center gap-3" aria-label="Thirupathi Steels, home">
            <span className="relative w-10 h-10 flex-shrink-0">
              <Image
                src="/images/logo/Teal T and Steel S Emblem-4.png"
                alt=""
                fill
                sizes="44px"
                className="object-contain"
                priority
              />
            </span>
            <span className="font-display text-xl font-bold uppercase leading-none tracking-wide whitespace-nowrap">
              Thirupathi Steels
            </span>
          </Link>

          <nav aria-label="Main" className="hidden lg:flex items-center gap-7">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'py-2 text-[15px] font-medium whitespace-nowrap underline-offset-8 decoration-2 hover:underline',
                  isActive(item.href) && 'underline decoration-hazard',
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <Button
            href={contact.whatsapp.link}
            variant={clear ? 'outline' : 'secondary'}
            size="sm"
            className="hidden sm:inline-flex ml-auto lg:ml-0"
          >
            <MessageCircle aria-hidden="true" className="w-4 h-4" />
            <span>WhatsApp us</span>
          </Button>

          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="lg:hidden -mr-2 p-2 rounded-full hover:bg-black/5 cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={open}
          >
            {open ? <X aria-hidden="true" className="w-6 h-6" /> : <Menu aria-hidden="true" className="w-6 h-6" />}
          </button>
        </div>

        {open && (
          <div className="lg:hidden absolute inset-x-0 top-full h-[calc(100svh-5rem)] overflow-y-auto bg-white px-5 pt-4 pb-10 flex flex-col">
            <nav aria-label="Mobile" className="flex flex-col">
              {[{ label: 'Home', href: '/' }, ...NAV_ITEMS].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={cn(
                    'py-3 text-2xl font-semibold tracking-tight leading-none',
                    isActive(item.href) ? 'text-brand-600' : 'hover:text-brand-600',
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto pt-8 grid gap-3">
              <Button href={contact.whatsapp.link} variant="secondary" size="lg">
                <MessageCircle aria-hidden="true" className="w-5 h-5" />
                <span>WhatsApp us</span>
              </Button>
              <Button href={`tel:${contact.phones[0].tel}`} variant="outline" size="lg">
                Call {contact.phones[0].display}
              </Button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
