import { href } from '../lib/paths.ts'
export function GET() {
  const base = import.meta.env.BASE_URL
  const sitemap = new URL(href(base, 'sitemap.xml'), import.meta.env.SITE)
  const allow =
    !import.meta.env.DEV && import.meta.env.BLOG_ROBOTS === 'index,follow'
  return new Response(
    'User-agent: *\n' +
      (allow
        ? 'Allow: ' + base + '\nSitemap: ' + sitemap
        : 'Disallow: ' + base) +
      '\n',
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
