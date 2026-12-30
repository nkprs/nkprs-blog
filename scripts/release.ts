import fs from 'node:fs'
import files from './release-files.json' with { type: 'json' }
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { parse, type DefaultTreeAdapterMap } from 'parse5'
import { profile } from '../src/lib/profile.ts'

const { site, base, robots } = profile()
const { ROUTES, RELEASE, FILES, GITHUB_OUTPUT } = process.env
function inventory(
  root: string,
  inspect?: (name: string, bytes: Buffer) => void,
  allowed?: (dir: string) => boolean,
) {
  const hashes: Record<string, string> = {}
  function walk(dir: string) {
    for (const entry of fs.readdirSync(root + '/' + dir, {
      withFileTypes: true,
    })) {
      const name = dir + entry.name
      if (entry.isDirectory()) {
        assert(!allowed || allowed(name))
        walk(name + '/')
      } else {
        assert(entry.isFile())
        const bytes = fs.readFileSync(root + '/' + name)
        assert(bytes.length)
        inspect?.(name, bytes)
        hashes[name] = createHash('sha256').update(bytes).digest('hex')
      }
    }
  }
  assert(fs.lstatSync(root).isDirectory())
  walk('')
  return hashes
}

const modulePath = /^_astro\/[\w-][\w.-]*\.js$/
const imagePath = /^_astro\/[\w-][\w.-]*\.(png|jpe?g|avif|webp)$/

function checkPage(data: Buffer, url: string | null, used: Set<string>) {
  const canonical: string[] = []
  const policies: string[] = []
  function visit(node: DefaultTreeAdapterMap['node']) {
    if ('tagName' in node) {
      const tag = node.tagName.toLowerCase()
      const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]))
      if (tag === 'script') {
        assert.equal(attrs.type, 'module')
        assert(attrs.src?.startsWith(base))
        const name = attrs.src.slice(base.length)
        assert(modulePath.test(name))
        assert.equal(node.childNodes.length, 0)
        used.add(name)
      }
      assert(!['base', 'iframe', 'object', 'embed', 'template'].includes(tag))
      assert(!Object.keys(attrs).some((key) => /^on/i.test(key)))
      if (tag === 'link' && attrs.rel === 'canonical')
        canonical.push(attrs.href)
      if (tag === 'meta' && attrs.name === 'robots')
        policies.push(attrs.content)
      if (tag === 'img') {
        assert(attrs.src.startsWith(base + '_astro/'))
        const name = attrs.src.slice(base.length)
        assert(imagePath.test(name))
        used.add(name)
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(visit)
  }
  visit(parse(data.toString()))
  assert.deepEqual(canonical, url ? [url] : [])
  assert.deepEqual(policies, [url ? robots : 'noindex'])
}

function validate() {
  assert(
    (site === 'https://nkprs.github.io' && base === '/nkprs-blog/') ||
      (site === 'https://nkprs.ru' && base === '/'),
  )
  const routes: string[] = JSON.parse(ROUTES!)
  assert(
    Array.isArray(routes) &&
      routes.length &&
      new Set(routes).size === routes.length,
  )
  for (const route of routes)
    assert.match(route, /^(ru|en)\/posts\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/)
  const pages = ['', 'ru/', 'en/', ...routes].map(
    (route) => route + 'index.html',
  )
  const { errors } = files
  const required = new Set([
    ...pages,
    ...errors,
    ...files.static,
    ...pages.flatMap((page) =>
      files.perPage.map((file) => page.slice(0, -10) + file),
    ),
    'release.txt',
  ])
  if (site === 'https://nkprs.ru') {
    required.add('CNAME')
    assert.equal(fs.readFileSync('dist/CNAME', 'utf8'), 'nkprs.ru\n')
  }
  const used = new Set<string>()
  const linkedAssets = new Set<string>()
  const hashes = inventory(
    'dist',
    (name, bytes) => {
      if (!required.has(name)) {
        const asset = /^_astro\/[\w-][\w.-]*\.(\w+)$/.exec(name)
        assert(asset && files.assets.includes(asset[1]), name)
        if (modulePath.test(name) || imagePath.test(name))
          linkedAssets.add(name)
      }
      for (const forbidden of [
        'cloudflareinsights.com',
        'BEGIN PRIVATE KEY',
        'localhost:4321',
      ])
        assert(!bytes.includes(forbidden))
      if (errors.includes(name)) checkPage(bytes, null, used)
      if (pages.includes(name))
        checkPage(bytes, site + base + name.slice(0, -10), used)
    },
    (dir) =>
      dir === '_astro' ||
      errors.some((name) => name.startsWith(dir + '/')) ||
      pages.some((name) => name.startsWith(dir + '/')),
  )
  for (const name of required) assert(Object.hasOwn(hashes, name))
  assert.deepEqual(used, linkedAssets)
  assert.equal(fs.readFileSync('dist/release.txt', 'utf8'), RELEASE + '\n')
  return hashes
}

switch (process.argv[2]) {
  case 'inventory':
    assert(Object.keys(JSON.parse(FILES!)).length)
    assert.deepEqual(inventory('src/generated/posts'), JSON.parse(FILES!))
    break
  case 'finalize':
    assert(RELEASE && fs.lstatSync('dist').isDirectory())
    fs.writeFileSync('dist/release.txt', RELEASE + '\n', { flag: 'wx' })
    if (site === 'https://nkprs.ru')
      fs.writeFileSync('dist/CNAME', 'nkprs.ru\n', { flag: 'wx' })
    fs.appendFileSync(
      GITHUB_OUTPUT!,
      'hashes=' + JSON.stringify(validate()) + '\n',
    )
    break
  case 'validate':
    validate()
    break
  default:
    throw Error('Expected inventory, finalize or validate')
}
