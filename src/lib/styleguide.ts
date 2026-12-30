import { href } from './paths.ts'

export const guide = {
  lang: 'ru',
  title: 'Каталог оформления',
  description:
    'Шрифты, палитра и элементы блога на одной странице. Здесь можно сменить акцент и посмотреть примеры книжной вёрстки.',
  date: '2026-12-30',
  slug: 'styleguide',
  tags: ['дизайн', 'типографика'],
  draft: true,
  url: href(import.meta.env.BASE_URL, 'styleguide/'),
} as const
