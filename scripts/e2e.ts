import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { preview } from 'astro'
import { chromium } from 'playwright-core'
import { profile } from '../src/lib/profile.ts'
import { languages } from '../src/lib/paths.ts'

const { site, base, robots } = profile()
const routes = new Set(
  readdirSync('dist', { recursive: true, encoding: 'utf8' })
    .filter((name) => /(^|\/)index\.html$/.test(name))
    .map((name) => base + name.slice(0, -'index.html'.length)),
)
const server = await preview({ server: { host: '127.0.0.1', port: 4382 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const origin = 'http://127.0.0.1:' + server.port
  const failures: string[] = []
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.status() + ' ' + r.url())
  })
  page.on('requestfailed', (r) => failures.push(r.url()))
  page.on('pageerror', (error) => failures.push(error.message))

  async function waitForLogo() {
    await page.waitForLoadState('networkidle')
    await page.evaluate(async () => {
      if (!(await document.fonts.load('900 48px Playfair')).length)
        throw Error('Missing Playfair')
    })
  }
  async function checkPage(route: string) {
    const url = origin + route
    assert.equal((await page.goto(url))?.status(), 200, url)
    assert.equal(page.url(), url)
    assert.equal(await page.locator('main h1').count(), 1, url)
    assert.equal(
      await page.locator('link[rel=canonical]').getAttribute('href'),
      site + route,
      url,
    )
    assert.equal(
      await page.locator('meta[name=robots]').getAttribute('content'),
      robots,
      url,
    )
    assert.equal(
      await page.locator('meta[property="og:image"]').getAttribute('content'),
      site + route + 'og.png',
    )
    await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      if (image.naturalWidth !== 1200 || image.naturalHeight !== 630)
        throw Error('Invalid OG image')
    }, route + 'og.png')
    await waitForLogo()
    for (const width of [320, 375, 1280, 1440]) {
      await page.setViewportSize({ width, height: 812 })
      await page.locator('main img').evaluateAll(async (images) => {
        await Promise.all(
          images.map(async (img) => {
            if (!(img instanceof HTMLImageElement))
              throw Error('Expected an image')
            img.loading = 'eager'
            await img.decode()
          }),
        )
      })
      const fits = await page.evaluate(() => {
        const root = document.documentElement
        return root.scrollWidth <= root.clientWidth
      })
      assert(fits, url + ' overflows at ' + width + 'px')
    }
  }

  await checkPage(base)
  const sitemap = await page.request.get(origin + base + 'sitemap.xml')
  assert.equal(sitemap.status(), 200)
  const included = [...routes].filter(
    (route) => !route.endsWith('/pages-check/') && route !== base + '503/',
  )
  assert.deepEqual(
    await page.evaluate(
      (text) => {
        const xml = new DOMParser().parseFromString(text, 'application/xml')
        return Array.from(
          xml.querySelectorAll('loc'),
          (el) => el.textContent,
        ).sort()
      },
      await sitemap.text(),
    ),
    included.map((route) => site + route).sort(),
  )
  const policy = await page.request.get(origin + base + 'robots.txt')
  assert.equal(policy.status(), 200)
  assert(
    (await policy.text()).includes(
      robots === 'noindex'
        ? 'Disallow: ' + base
        : 'Sitemap: ' + site + base + 'sitemap.xml',
    ),
  )
  for (const lang of languages) {
    const feed = base + lang + '/'
    const rss = await page.request.get(origin + feed + 'rss.xml')
    assert.equal(rss.status(), 200)
    assert.deepEqual(
      await page.evaluate(
        (text) => {
          const xml = new DOMParser().parseFromString(text, 'application/xml')
          if (!xml.querySelector('rss > channel')) throw Error('Invalid RSS')
          return Array.from(
            xml.querySelectorAll('item > link'),
            (el) => el.textContent,
          ).sort()
        },
        await rss.text(),
      ),
      included
        .filter((route) => route.startsWith(feed + 'posts/'))
        .map((route) => site + route)
        .sort(),
    )
    const other = lang === 'ru' ? 'en' : 'ru'
    const alternate = base + other + '/'
    await page.goto(origin + base)
    await waitForLogo()
    await page.locator('main a[href="' + feed + '"]').click()
    assert.equal(page.url(), origin + feed)
    await waitForLogo()
    await checkPage(feed)
    const articles = await page
      .locator('main section h2 a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    const expected = [...routes].filter((route) =>
      route.startsWith(feed + 'posts/'),
    )
    assert.deepEqual(articles.sort(), expected.sort())
    await waitForLogo()
    await page.locator('nav a').click()
    assert.equal(page.url(), origin + alternate)
    await waitForLogo()

    for (const route of expected) {
      await checkPage(route)
      assert.equal(await page.locator('article h1').count(), 1)
      const translation = alternate + route.slice(feed.length)
      const paired = routes.has(translation)
      assert.equal(await page.locator('link[hreflang]').count(), paired ? 2 : 0)
      assert.equal(await page.locator('nav a').count(), paired ? 1 : 0)
      if (paired) {
        await waitForLogo()
        await page.locator('nav a').click()
        assert.equal(page.url(), origin + translation)
        await waitForLogo()
        await page.locator('nav a').click()
        assert.equal(page.url(), origin + route)
      }
      await waitForLogo()
      await page.getByRole('link', { name: 'nkprs.blog', exact: true }).click()
      assert.equal(page.url(), origin + feed)
      await waitForLogo()
      await checkPage(route)
      await page.locator('main > a').click()
      assert.equal(page.url(), origin + feed)
      await waitForLogo()
    }
  }
  const errors = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 720 },
  })
  for (const [path, code] of [
    ['ru/posts/missing/unknown/', 404],
    ['500.html', 500],
    ['503/', 503],
  ] as const) {
    const response = await errors.goto(origin + base + path)
    assert.equal(response?.status(), code === 404 ? 404 : 200, path)
    assert.equal(
      await errors.locator('h1 .ordinal').textContent(),
      String(code),
    )
    assert.equal(
      await errors.locator('meta[name=robots]').getAttribute('content'),
      'noindex',
    )
    assert.deepEqual(
      await errors
        .locator('nav a')
        .evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
      languages.map((lang) => base + lang + '/'),
    )
    assert(
      await errors.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  }
  assert.deepEqual(failures, [])
  console.log('Chrome 320–1440px OK', base, routes.size, 'pages')
} finally {
  await browser?.close()
  await server.stop()
}
