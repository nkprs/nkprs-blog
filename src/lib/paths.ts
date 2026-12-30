export const languages = ['ru', 'en'] as const
type Lang = (typeof languages)[number]
type Targets = Record<Lang, { origin: string; prefix: string }>

export function href(base: string, path = '') {
  if (/^(?:[a-z]+:|\/\/)|[\\?#]|(?:^|\/)\.{1,2}(?:\/|$)/i.test(path))
    throw Error('Expected internal path')
  const prefix = base.replace(/\/+$/, '') + '/'
  const suffix = path.replace(/^\/+/, '')
  return prefix !== '/' && ('/' + suffix).startsWith(prefix)
    ? '/' + suffix
    : prefix + suffix
}

export function targets(site: string, base: string): Targets {
  return Object.fromEntries(
    languages.map((lang) => [
      lang,
      {
        origin: new URL(site).origin,
        prefix: href(base, lang + '/'),
      },
    ]),
  ) as Targets
}

export function address(map: Targets, lang: Lang, slug?: string) {
  const { origin, prefix } = map[lang]
  if (slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    throw Error('Invalid slug')
  return new URL(href(prefix, slug ? 'posts/' + slug + '/' : ''), origin)
}

export function link(map: Targets, from: Lang, lang: Lang, slug?: string) {
  const url = address(map, lang, slug)
  return url.origin === map[from].origin ? url.pathname : url.href
}
