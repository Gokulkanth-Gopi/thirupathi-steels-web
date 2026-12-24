'use client';

import { createContext, useContext } from 'react';
import type { ShopContact } from '@/lib/business';

const Context = createContext<ShopContact | null>(null);

export const ShopContactProvider = Context.Provider;

/** Phones, WhatsApp, address and hours as saved in Admin > Settings. */
export function useShopContact(): ShopContact {
  const contact = useContext(Context);
  if (!contact) throw new Error('useShopContact needs ShopContactProvider (see app/layout.tsx)');
  return contact;
}
