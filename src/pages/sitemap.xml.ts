import { map, publishedPosts } from '../lib/posts'
import { address, languages } from '../lib/paths.ts'
export async function GET() {
  const urls = [
    new URL(import.meta.env.BASE_URL, import.meta.env.SITE),
    ...languages.map((lang) => address(map, lang)),
    ...(await publishedPosts()).map(({ data }) =>
      address(map, data.lang, data.slug),
    ),
  ]
  const entries = urls
    .map((url) => '<url><loc>' + url.href + '</loc></url>')
    .join('\n')
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      entries +
      '\n</urlset>\n',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
