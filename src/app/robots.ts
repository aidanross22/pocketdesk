import type { MetadataRoute } from 'next';
import { SITE_ORIGIN } from '@/lib/domains';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/book/', '/site/', '/privacy', '/terms'],
        disallow: ['/hq/', '/app/', '/setup', '/api/'],
      },
    ],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
