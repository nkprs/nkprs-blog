import fs from 'node:fs'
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

// Review the compiled module before updating this digest (shasum -a 256 dist/_astro/*.js).
const logoModule =
  /^_astro\/FisheyeLogo\.astro_astro_type_script_index_0_lang\.[\w-]+\.js$/
const logoDigest =
  'b3ff18cee51125f1cbfd4537f50d2dad51f449a9bafc82cbc6f9ab8d62f05a60'

function checkPage(data: Buffer, url: string, used: Set<string>) {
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
        assert(logoModule.test(name))
        assert.equal(node.childNodes.length, 0)
        used.add(name)
      }
      assert(!['iframe', 'object', 'embed', 'template'].includes(tag))
      assert(!Object.keys(attrs).some((key) => /^on/i.test(key)))
      if (tag === 'link' && attrs.rel === 'canonical')
        canonical.push(attrs.href)
      if (tag === 'meta' && attrs.name === 'robots')
        policies.push(attrs.content)
      if (tag === 'img') {
        assert(attrs.src.startsWith(base + '_astro/'))
        used.add(attrs.src.slice(base.length))
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(visit)
  }
  visit(parse(data.toString()))
  assert.deepEqual(canonical, [url])
  assert.deepEqual(policies, [robots])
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
  const required = new Set([...pages, 'favicon.svg', 'release.txt'])
  if (site === 'https://nkprs.ru') {
    required.add('CNAME')
    assert.equal(fs.readFileSync('dist/CNAME', 'utf8'), 'nkprs.ru\n')
  }
  const used = new Set<string>()
  const media = new Set<string>()
  const hashes = inventory(
    'dist',
    (name, bytes) => {
      if (logoModule.test(name)) {
        assert.equal(
          createHash('sha256').update(bytes).digest('hex'),
          logoDigest,
        )
        media.add(name)
      } else if (/^_astro\/playfair\.[\w-]+\.woff2$/.test(name)) {
        assert(
          bytes.equals(
            fs.readFileSync(
              new URL('../src/logo/playfair.woff2', import.meta.url),
            ),
          ),
        )
      } else if (/^_astro\/[\w-][\w.-]*\.(png|jpe?g|avif|webp)$/.test(name))
        media.add(name)
      else
        assert(
          required.has(name) || /^_astro\/[\w-][\w.-]*\.css$/.test(name),
          name,
        )
      for (const forbidden of [
        'cloudflareinsights.com',
        'BEGIN PRIVATE KEY',
        'localhost:4321',
      ])
        assert(!bytes.includes(forbidden))
      if (pages.includes(name))
        checkPage(bytes, site + base + name.slice(0, -10), used)
    },
    (dir) =>
      dir === '_astro' || pages.some((name) => name.startsWith(dir + '/')),
  )
  for (const name of required) assert(Object.hasOwn(hashes, name))
  assert.deepEqual(used, media)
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
