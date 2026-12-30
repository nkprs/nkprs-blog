import { defineConfig } from 'astro/config'
import { unified } from '@astrojs/markdown-remark'
import { visit } from 'unist-util-visit'
import { targets, link } from './src/lib/paths.mjs'

import { profile } from './src/lib/profile.mjs'
const { site, base, robots } = profile()
const map = targets(site, base)

function postLinks() {
  return (tree, file) => {
    visit(tree, (node) => {
      if (
        !['link', 'definition'].includes(node.type) ||
        !node.url.startsWith('post:')
      )
        return
      const from = file.data.astro.frontmatter.lang
      const match = /^post:(?:(ru|en):)?([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(
        node.url,
      )
      if (!match) file.fail('Invalid post link', node)
      node.url = link(map, from, match[1] ?? from, match[2])
    })
  }
}

export default defineConfig({
  cacheDir: './.astro/cache',
  vite: {
    define: { 'import.meta.env.BLOG_ROBOTS': JSON.stringify(robots) },
    cacheDir: './.astro/vite',
  },
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  markdown: { processor: unified({ remarkPlugins: [postLinks] }) },
})
