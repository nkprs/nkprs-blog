import { defineConfig } from 'astro/config'
import { unified } from '@astrojs/markdown-remark'
import { visit } from 'unist-util-visit'
import { targets, link } from './src/lib/paths.ts'

import { profile } from './src/lib/profile.ts'
const { site, base, robots } = profile()
const map = targets(site, base)

function postLinks() {
  return (tree: import('mdast').Root, file: import('vfile').VFile) => {
    visit(tree, (node) => {
      if (
        (node.type !== 'link' && node.type !== 'definition') ||
        !node.url.startsWith('post:')
      )
        return
      const from = file.data.astro?.frontmatter?.lang
      if (from !== 'ru' && from !== 'en') throw Error('Missing language')
      const match = /^post:(?:(ru|en):)?([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(
        node.url,
      )
      if (!match) file.fail('Invalid post link', node)
      node.url = link(
        map,
        from,
        match[1] === 'ru' || match[1] === 'en' ? match[1] : from,
        match[2],
      )
    })
  }
}

export default defineConfig({
  integrations: [
    {
      name: 'local-styleguide',
      hooks: {
        'astro:config:setup': ({ command, injectRoute }) => {
          if (command === 'dev')
            injectRoute({
              pattern: '/styleguide',
              entrypoint: './src/styleguide.astro',
            })
        },
      },
    },
  ],
  cacheDir: './.astro/cache',
  vite: {
    server: { strictPort: true },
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
