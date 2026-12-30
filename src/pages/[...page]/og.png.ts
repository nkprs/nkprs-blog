import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import type { APIRoute } from 'astro'
import { labels, posts } from '../../lib/posts'
import { languages } from '../../lib/paths.ts'

export async function getStaticPaths() {
  return [
    {
      params: { page: undefined },
      props: { title: 'Технический блог', label: 'RU  /  EN' },
    },
    ...languages.map((lang) => ({
      params: { page: lang },
      props: { title: labels[lang].title, label: lang.toUpperCase() },
    })),
    ...(await posts())
      .filter(({ data }) => !data.draft)
      .map(({ data }) => ({
        params: { page: data.lang + '/posts/' + data.slug },
        props: {
          title: data.title,
          label: data.lang.toUpperCase() + '   /   ' + data.date,
        },
      })),
  ]
}

function register(file: string, name: string) {
  if (!GlobalFonts.has(name) && !GlobalFonts.registerFromPath(file, name))
    throw Error('Missing font ' + name)
}
register('src/logo/playfair.woff2', 'Masthead')
for (const subset of ['latin', 'cyrillic']) {
  register(
    'node_modules/@fontsource-variable/literata/files/literata-' +
      subset +
      '-wght-normal.woff2',
    'Book' + subset,
  )
}
register(
  'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2',
  'Caption',
)

export const GET: APIRoute = ({ props }) => {
  const canvas = createCanvas(1200, 630)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f8f7f4'
  ctx.fillRect(0, 0, 1200, 630)
  ctx.fillStyle = '#191919'
  ctx.font = '900 84px Masthead'
  ctx.fillText('nkprs.blog', 68, 114)
  ctx.fillRect(72, 159, 1056, 3)
  ctx.fillRect(72, 166, 1056, 1)
  ctx.fillStyle = '#096552'
  ctx.font = '500 27px Caption'
  ctx.textAlign = 'right'
  ctx.fillText(props.label, 1128, 112)
  ctx.fillRect(72, 558, 1056, 4)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#191919'
  for (let size = 88; size >= 40; size -= 4) {
    ctx.font = '700 ' + size + 'px Booklatin, Bookcyrillic'
    const lines: string[] = []
    let line = ''
    for (const word of props.title.split(/\s+/)) {
      const next = line ? line + ' ' + word : word
      if (line && ctx.measureText(next).width > 1056) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
    const fit =
      lines.length * size * 1.25 <= 336 &&
      lines.every((l) => ctx.measureText(l).width <= 1056)
    if (!fit && size > 40) continue
    if (lines.length > 6) {
      lines.length = 6
      lines[5] += '…'
    }
    lines.forEach((text, i) =>
      ctx.fillText(
        text,
        72,
        360 + size * 0.33 + (i - (lines.length - 1) / 2) * size * 1.25,
        1056,
      ),
    )
    break
  }
  return new Response(new Uint8Array(canvas.toBuffer('image/png')), {
    headers: { 'Content-Type': 'image/png' },
  })
}
