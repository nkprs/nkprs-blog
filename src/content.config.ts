import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const revision = z.number().int().positive()
const text = z.string().trim().min(1)
export const collections = {
  posts: defineCollection({
    loader: glob({
      base: './src/generated/posts',
      pattern: '*/{ru,en}.md',
      generateId: ({ entry }) => entry.replace(/\.md$/, ''),
    }),
    schema: z
      .strictObject({
        id: slug,
        slug,
        lang: z.enum(['ru', 'en']),
        revision,
        sourceRevision: revision.optional(),
        title: text,
        description: text,
        date: z.iso.date(),
        tags: z.array(text),
        draft: z.boolean(),
      })
      .refine(
        (d) => d.id === d.slug && (d.lang === 'en') === !!d.sourceRevision,
      ),
  }),
}
