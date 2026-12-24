import { unstable_cache } from 'next/cache';
import { BUSINESS_INFO } from '@/lib/constants/business';
import { DEFAULT_YARD_SETTINGS, getYardSettings, YardSettingsMap } from '@/lib/db/settings';

export const CONTACT_TAG = 'shop-contact';

/** The shop details staff can change under Admin > Settings. */
export interface ShopContact {
  phones: { display: string; tel: string }[];
  whatsapp: { number: string; link: string };
  address: string;
  hours: string[];
  gstin: string;
}

export const DEFAULT_CONTACT: ShopContact = {
  phones: BUSINESS_INFO.phones.map(({ display, tel }) => ({ display, tel })),
  whatsapp: BUSINESS_INFO.whatsapp,
  address: BUSINESS_INFO.address.full,
  hours: [BUSINESS_INFO.operatingHours.weekdays, BUSINESS_INFO.operatingHours.sunday],
  gstin: BUSINESS_INFO.gstin,
};

/** "90034 61089" and "+91 90034 61089" both dial as +919003461089. */
const international = (phone: string) => {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length === 10 ? `91${digits}` : digits;
};

export function toShopContact(s: YardSettingsMap): ShopContact {
  const number = international(s.whatsapp_number) || DEFAULT_CONTACT.whatsapp.number;
  return {
    phones: [s.phone_primary, s.phone_secondary]
      .filter((p) => international(p))
      .map((p) => ({ display: p, tel: `+${international(p)}` })),
    whatsapp: { number, link: DEFAULT_CONTACT.whatsapp.link.replace(DEFAULT_CONTACT.whatsapp.number, number) },
    address: s.yard_location,
    // until someone edits the hours, the site keeps its fuller two-line wording
    hours: s.operating_hours === DEFAULT_YARD_SETTINGS.operating_hours ? DEFAULT_CONTACT.hours : [s.operating_hours],
    gstin: s.gstin,
  };
}

/** Saving the settings refreshes this at once; the five minutes cover a database that was away during the build. */
export const getShopContact = unstable_cache(async () => toShopContact(await getYardSettings()), ['shop-contact'], {
  tags: [CONTACT_TAG],
  revalidate: 300,
});
