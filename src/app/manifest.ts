import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pocket Desk — AI Command Center for Local Trades',
    short_name: 'Pocket Desk',
    description:
      'AI-native operating system, missed-call text-back, photo-to-quote estimates, and booking platform built for local trades and field service crews.',
    start_url: '/',
    display: 'standalone',
    background_color: '#030305',
    theme_color: '#030305',
    icons: [
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
