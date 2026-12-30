import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const env = {
  BLOG_SITE: 'https://nkprs.github.io',
  BLOG_BASE: '/nkprs-blog/',
  ROUTES: '["ru/posts/test/"]',
  RELEASE: 'trial',
}

function fixture(t: import('node:test').TestContext) {
  const cwd = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'publish-')),
  )
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const file = (name: string) => path.join(cwd, name)
  function write(name: string, data: string) {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true })
    fs.writeFileSync(file(name), data)
  }
  function run(command: string, args: string[], fail = false, extra = {}) {
    const result = spawnSync(command, args, {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        ...env,
        BLOG_MODE: 'preview',
        BLOG_INDEX: 'false',
        ...extra,
        GITHUB_WORKSPACE: cwd,
        GITHUB_OUTPUT: file('outputs'),
        GIT_CONFIG_GLOBAL: os.devNull,
        GIT_CONFIG_NOSYSTEM: '1',
      },
    })
    assert.equal(result.status, fail ? 1 : 0, result.stderr)
    return result.stdout.trim()
  }
  const check = (fail = false, extra = {}) =>
    run(
      process.execPath,
      [path.join(root, 'scripts/release.ts'), 'validate'],
      fail,
      extra,
    )
  function build(profile: Pick<typeof env, 'BLOG_SITE' | 'BLOG_BASE'> = env) {
    for (const route of ['', 'ru/', 'en/', 'ru/posts/test/']) {
      write(
        'dist/' + route + 'index.html',
        '<meta name="robots" content="noindex"><link rel="canonical" href="' +
          profile.BLOG_SITE +
          profile.BLOG_BASE +
          route +
          '"><main><h1>Test</h1><article>ok</article></main>',
      )
    }
    for (const route of ['', 'ru/', 'en/', 'ru/posts/test/'])
      write('dist/' + route + 'og.png', 'png')
    for (const file of [
      'robots.txt',
      'sitemap.xml',
      'ru/rss.xml',
      'en/rss.xml',
    ])
      write('dist/' + file, 'fixture')
    for (const name of ['404.html', '500.html', '503/index.html'])
      write('dist/' + name, '<meta name="robots" content="noindex">')
    write('dist/favicon.svg', '<svg/>')
    write('dist/release.txt', 'trial\n')
  }
  return { file, write, run, check, build }
}

test('reject altered approved artifact', (t) => {
  const { run, write } = fixture(t)
  write('src/generated/posts/test/en.md', 'extra')
  run(
    process.execPath,
    [path.join(root, 'scripts/release.ts'), 'inventory'],
    true,
    {
      FILES: '{"test/ru.md":"wrong"}',
    },
  )
})

test('exact routes, media, scripts, symlinks and CNAME', (t) => {
  const { file, write, check, build } = fixture(t)
  build()
  check()
  check(true, { ROUTES: '[]' })
  check(true, { RELEASE: 'stale' })
  for (const name of [
    'CNAME',
    'secret.md',
    '.env',
    'key.pem',
    'dist/index.html',
    'en/posts/test/index.html',
    '_astro/x.map',
    '_astro/unused.png',
  ]) {
    write('dist/' + name, 'x')
    check(true)
    fs.rmSync(
      file(
        'dist/' +
          name
            .split('/')
            .slice(0, name.startsWith('en/') ? 2 : 1)
            .join('/'),
      ),
      { recursive: true },
    )
  }
  fs.symlinkSync('index.html', file('dist/link'))
  check(true)
  fs.unlinkSync(file('dist/link'))
  fs.appendFileSync(file('dist/index.html'), '<p>Ordinary prose</p>')
  check()
  for (const marker of [
    'BEGIN PRIVATE KEY',
    '<script src="tracker.js"></script>',
  ]) {
    fs.appendFileSync(file('dist/index.html'), marker)
    check(true)
    build()
  }
  const domain = { BLOG_BASE: '/', BLOG_SITE: 'https://nkprs.ru' }
  build(domain)
  check(true, domain)
  write('dist/CNAME', 'wrong.example\n')
  check(true, domain)
  write('dist/CNAME', 'nkprs.ru\n')
  check(false, domain)
})

test('only linked local modules are accepted with either base', (t) => {
  const { build, check, file, write } = fixture(t)
  write('dist/_astro/app.123.js', 'export {}')
  write('dist/_astro/font.456.woff2', 'font')
  for (const profile of [
    env,
    { BLOG_BASE: '/', BLOG_SITE: 'https://nkprs.ru' },
  ]) {
    build(profile)
    if (profile.BLOG_BASE === '/') write('dist/CNAME', 'nkprs.ru\n')
    const page = file('dist/index.html')
    const src = profile.BLOG_BASE + '_astro/app.123.js'
    const tag = '<script type="module" src="' + src + '"></script>'
    check(true, profile)
    fs.appendFileSync(page, tag)
    check(false, profile)
    for (const extra of [
      '<script type="module">alert(1)</script>',
      '<script type="module" src="https://example.org/app.js"></script>',
      '<base href="https://example.org/">',
      '<script src="' + src + '"></script>',
      tag.replace('app.123', 'missing'),
      tag.replace('></script>', '>alert(1)</script>'),
    ]) {
      build(profile)
      fs.appendFileSync(page, tag + extra)
      check(true, profile)
    }
  }
})
