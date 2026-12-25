import type { MetadataRoute } from 'next';
import { SITE_ORIGIN } from '@/lib/domains';

const DISALLOWED_PATHS = ['/hq', '/hq/', '/api/', '/auth/', '/app/', '/setup'];

const AI_AND_SEARCH_CRAWLERS = [
  'Googlebot',
  'Googlebot-Image',
  'Google-Extended',
  'Bingbot',
  'OAI-SearchBot',
  'GPTBot',
  'ChatGPT-User',
  'PerplexityBot',
  'ClaudeBot',
  'anthropic-ai',
  'Applebot',
  'Applebot-Extended',
] as const;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      ...AI_AND_SEARCH_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: '/',
        disallow: DISALLOWED_PATHS,
      })),
      {
        userAgent: '*',
        allow: ['/', '/book/', '/site/', '/privacy', '/terms', '/llms.txt'],
        disallow: DISALLOWED_PATHS,
      },
    ],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
    host: SITE_ORIGIN,
  };
}
