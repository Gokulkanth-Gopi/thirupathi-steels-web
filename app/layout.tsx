import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { LayoutChrome } from '@/components/layout/LayoutChrome';
import { ShopContactProvider } from '@/components/layout/ShopContactContext';
import { getShopContact } from '@/lib/business';
import { constructMetadata, getLocalBusinessJsonLd } from '@/lib/seo';

// Font files live in the repo so a build never depends on Google Fonts answering.
const sans = localFont({
  src: [
    { path: './fonts/barlow-400.woff2', weight: '400' },
    { path: './fonts/barlow-500.woff2', weight: '500' },
    { path: './fonts/barlow-600.woff2', weight: '600' },
    { path: './fonts/barlow-700.woff2', weight: '700' },
  ],
  variable: '--face-sans',
});
const display = localFont({
  src: [
    { path: './fonts/barlow-condensed-600.woff2', weight: '600' },
    { path: './fonts/barlow-condensed-700.woff2', weight: '700' },
    { path: './fonts/barlow-condensed-800.woff2', weight: '800' },
  ],
  variable: '--face-display',
});
const mono = localFont({ src: './fonts/jetbrains-mono.woff2', weight: '400 600', variable: '--face-mono' });

export const metadata: Metadata = constructMetadata();
export const viewport: Viewport = { themeColor: '#12191D' };

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const contact = await getShopContact();
  const jsonLd = getLocalBusinessJsonLd(contact);

  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} ${display.variable} ${mono.variable} dark scroll-smooth`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // Guard against browser extension injection bugs (e.g. Brave iOS WalletTabHelper)
                  window.addEventListener('error', function(e) {
                    if (e && e.message && (
                      e.message.indexOf('ethereum') !== -1 ||
                      e.message.indexOf('selectedAddress') !== -1
                    )) {
                      e.preventDefault();
                      e.stopPropagation();
                      return true;
                    }
                  }, true);

                  // Safe stub so attempts like 'window.ethereum.selectedAddress = undefined' do not throw TypeError
                  if (typeof window !== 'undefined' && typeof window.ethereum === 'undefined') {
                    var _eth = {};
                    Object.defineProperty(window, 'ethereum', {
                      get: function() { return _eth; },
                      set: function(val) { _eth = val; },
                      configurable: true,
                      enumerable: false
                    });
                  }
                } catch (_) {}
              })();
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-slate-950 text-slate-100 flex flex-col min-h-screen">
        <ShopContactProvider value={contact}>
          <LayoutChrome>{children}</LayoutChrome>
        </ShopContactProvider>
      </body>
    </html>
  );
}
