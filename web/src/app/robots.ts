import type { MetadataRoute } from 'next'
import { portalUrl } from '@/lib/mailer'

export const dynamic = 'force-dynamic'

/**
 * Everything public is open to search engines; the staff portal and private report links are not.
 * Crawlers that only collect pages to train AI models (and download every photo, using the site's bandwidth) are
 * turned away. Search engines, and the AI search tools that send visitors (OAI-SearchBot, PerplexityBot), still get in.
 */
const TRAINING_ONLY = ['GPTBot', 'CCBot', 'Bytespider', 'meta-externalagent', 'ClaudeBot', 'anthropic-ai', 'Amazonbot', 'Applebot-Extended', 'Google-Extended', 'Diffbot', 'omgili', 'ImagesiftBot']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin', '/report/', '/api/'] },
      { userAgent: TRAINING_ONLY, disallow: '/' },
    ],
    sitemap: portalUrl('/sitemap.xml'),
  }
}
