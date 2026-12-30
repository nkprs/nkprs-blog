export function profile(env: Record<string, string | undefined> = process.env) {
  const site = env.BLOG_SITE ?? 'http://localhost:4321'
  const base = env.BLOG_BASE ?? '/nkprs-blog/'
  const mode = env.BLOG_MODE ?? 'preview'
  const index = env.BLOG_INDEX ?? 'false'
  if (
    !['preview', 'production'].includes(mode) ||
    !['false', 'true'].includes(index) ||
    (mode !== 'production' && index === 'true')
  )
    throw Error('Invalid indexing policy')
  return {
    site,
    base,
    mode,
    robots: index === 'true' ? 'index,follow' : 'noindex',
  }
}
