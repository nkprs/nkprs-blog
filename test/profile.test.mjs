import test from 'node:test'
import assert from 'node:assert/strict'
import { profile } from '../src/lib/profile.mjs'
test('indexing requires explicit production opt-in', () => {
  assert.equal(profile({}).robots, 'noindex')
  assert.throws(() => profile({ BLOG_INDEX: 'true' }))
  assert.throws(() => profile({ BLOG_MODE: 'typo' }))
  assert.equal(profile({ BLOG_MODE: 'production' }).robots, 'noindex')
  assert.equal(
    profile({ BLOG_MODE: 'production', BLOG_INDEX: 'true' }).robots,
    'index,follow',
  )
})
