import { getCollection } from 'astro:content'
import ru from '../i18n/ru.json'
import en from '../i18n/en.json'
import { targets } from './paths.ts'

export const labels = { ru, en }
export type Lang = keyof typeof labels
export const other = (lang: Lang) => (lang === 'ru' ? 'en' : 'ru')
export const map = targets(import.meta.env.SITE!, import.meta.env.BASE_URL)
export function formatDate(date: string, lang: Lang) {
  return new Date(date).toLocaleDateString(lang, {
    dateStyle: 'long',
    timeZone: 'UTC',
  })
}
export async function posts() {
  const author = import.meta.env.DEV && import.meta.env.BLOG_AUTHOR === '1'
  const entries = await getCollection(
    'posts',
    ({ data }) => author || !data.draft,
  )
  for (const { id, data } of entries) {
    if (id !== data.id + '/' + data.lang)
      throw Error('Invalid post path: ' + id)
  }
  return entries.sort(
    (a, b) =>
      b.data.date.localeCompare(a.data.date) ||
      a.data.slug.localeCompare(b.data.slug),
  )
}

export async function publishedPosts() {
  return (await posts()).filter(
    ({ data }) => !data.draft && data.slug !== 'pages-check',
  )
}
