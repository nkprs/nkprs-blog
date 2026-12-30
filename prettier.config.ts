export default {
  plugins: ['prettier-plugin-astro'],
  semi: false,
  singleQuote: true,
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
} satisfies import('prettier').Config
