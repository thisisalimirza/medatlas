import { renderSitemapIndex, SITEMAP_HEADERS } from '@/lib/sitemaps'

// Sitemap index pointing at one sitemap per page type, so Search Console
// coverage can be read by type.
export const dynamic = 'force-static'

export function GET() {
  return new Response(renderSitemapIndex(), { headers: SITEMAP_HEADERS })
}
