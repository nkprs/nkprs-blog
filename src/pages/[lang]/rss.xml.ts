import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { labels, map, publishedPosts, type Lang } from '../../lib/posts'
import { address, languages } from '../../lib/paths.ts'

export function getStaticPaths() {
  return languages.map((lang) => ({ params: { lang } }))
}

export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang as Lang
  return rss({
    title: 'nkprs.blog · ' + labels[lang].title,
    description: labels[lang].description,
    site: address(map, lang),
    customData: '<language>' + lang + '</language>',
    items: (await publishedPosts())
      .filter(({ data }) => data.lang === lang)
      .map(({ data }) => ({
        title: data.title,
        description: data.description,
        pubDate: new Date(data.date),
        link: address(map, lang, data.slug).href,
        categories: data.tags,
      })),
  })
}
