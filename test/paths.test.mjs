import test from 'node:test'
import assert from 'node:assert/strict'
import { targets, href, address, link } from '../src/lib/paths.mjs'
test('base occurs exactly once', () => {
  for (const base of ['/', '/nkprs-blog/']) {
    const map = targets('https://nkprs.github.io', base)
    const path = base + 'ru/posts/demo/'
    assert.equal(link(map, 'ru', 'ru', 'demo'), path)
    assert.equal(href(base, path), path)
    assert.equal(
      address(map, 'ru', 'demo').href,
      'https://nkprs.github.io' + path,
    )
  }
  for (const path of ['//example.org', 'https://example.org', '../x'])
    assert.throws(() => href('/', path))
})
test('English site with its own origin and no language prefix', () => {
  const map = targets('https://nkprs.ru', '/')
  map.en = { origin: 'https://nkprs.com', prefix: '/' }
  assert.equal(link(map, 'ru', 'en', 'demo'), 'https://nkprs.com/posts/demo/')
  assert.equal(link(map, 'en', 'ru', 'demo'), 'https://nkprs.ru/ru/posts/demo/')
  assert.equal(link(map, 'en', 'en'), '/')
})
