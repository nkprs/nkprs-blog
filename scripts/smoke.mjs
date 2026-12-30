import { preview } from 'astro'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const base = process.env.BLOG_BASE ?? '/nkprs-blog/'
const site = process.env.BLOG_SITE ?? 'http://localhost:4321'
const server = await preview({ server: { host: '127.0.0.1', port: 4382 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  page.setDefaultTimeout(5000)
  const origin = 'http://127.0.0.1:' + server.port
  const failures = []
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url())
  })
  await page.goto(origin + base)
  await page.locator('main a[lang=en]').click()
  assert.equal(page.url(), origin + base + 'en/')
  await page.locator('nav a').click()
  assert.equal(page.url(), origin + base + 'ru/')
  await page.locator('section h2 a').first().click()
  const url = page.url()
  assert.ok(url.startsWith(origin + base + 'ru/posts/'))
  assert.equal((await page.reload()).status(), 200)
  assert.equal(
    await page.locator('link[rel=canonical]').getAttribute('href'),
    site + new URL(url).pathname,
  )
  assert.equal(
    await page.locator('meta[name=robots]').getAttribute('content'),
    'noindex',
  )
  await page
    .locator('article img')
    .first()
    .evaluate(async (img) => {
      await img.decode()
    })
  assert.ok(await page.locator('pre[data-language=go] span[style]').count())
  assert.equal(
    await page
      .locator('pre')
      .first()
      .evaluate((el) => getComputedStyle(el).overflowX),
    'auto',
  )
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    375,
  )
  assert.ok(
    await page
      .locator('h1')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 32),
  )
  if (await page.locator('nav a').count()) {
    assert.equal(await page.locator('link[hreflang]').count(), 2)
    await page.locator('nav a').click()
    assert.ok(page.url().startsWith(origin + base + 'en/posts/'))
    await page.locator('nav a').click()
    assert.equal(page.url(), url)
  } else assert.equal(await page.locator('link[hreflang]').count(), 0)
  await page.locator('article a[href="../../"]').click()
  assert.equal(page.url(), origin + base + 'ru/')
  assert.deepEqual(failures, [])
  console.log('Chrome 375px OK', base)
} finally {
  await browser?.close()
  await server.stop()
}
