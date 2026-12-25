import type { Metadata } from 'next';
import './globals.css';
import { PocketDeskProvider } from '@/components/providers/PocketDeskProvider';
import { FAQ_ITEMS } from '@/components/marketing/marketingData';
import { DEFAULT_SUPPORT_EMAIL, SITE_ORIGIN } from '@/lib/domains';

const SITE_TITLE =
  'Pocket Desk — AI Missed-Call Text-Back & Job OS for Local Trades';
const SITE_DESCRIPTION =
  'Stop losing $300–$1,200 jobs to missed calls. Pocket Desk texts callers back in 4 seconds, qualifies the job, books your calendar, and collects 5-star reviews automatically.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  manifest: '/manifest.webmanifest',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_ORIGIN,
    siteName: 'Pocket Desk',
    locale: 'en_CA',
    type: 'website',
    images: [
      {
        url: '/icon-512.png',
        width: 512,
        height: 512,
        alt: 'Pocket Desk — AI Missed-Call Text-Back & Job OS',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/icon-512.png'],
  },
  icons: {
    icon: [
      { url: '/icon.png', type: 'image/png', sizes: '192x192' },
      { url: '/favicon.ico', sizes: '48x48 32x32 16x16', type: 'image/x-icon' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

const JSON_LD_GRAPH = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: 'Pocket Desk',
      url: SITE_ORIGIN,
      email: DEFAULT_SUPPORT_EMAIL,
      logo: `${SITE_ORIGIN}/icon-512.png`,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Calgary',
        addressRegion: 'AB',
        addressCountry: 'CA',
      },
      areaServed: ['CA', 'US'],
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: DEFAULT_SUPPORT_EMAIL,
        availableLanguage: ['English'],
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_ORIGIN}/#software`,
      name: 'Pocket Desk',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, iOS, Android',
      url: SITE_ORIGIN,
      description: SITE_DESCRIPTION,
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'CAD',
        lowPrice: '199',
        highPrice: '449',
        offerCount: '2',
      },
    },
    {
      '@type': 'FAQPage',
      '@id': `${SITE_ORIGIN}/#faq`,
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-CA" className="dark h-full antialiased">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_GRAPH) }}
        />
      </head>
      <body className="min-h-full bg-[#07080D] text-[#F8FAFC] flex flex-col">
        <PocketDeskProvider>{children}</PocketDeskProvider>
      </body>
    </html>
  );
}
