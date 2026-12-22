import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import { light, dark } from './src/lib/shiki-theme.mjs';
import { codeBlocks } from './src/lib/code-blocks.mjs';
import rehypeDocs from './src/lib/rehype-docs.mjs';

// Set SITE_URL at build time to get canonical links and a sitemap.
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  integrations: [mdx(), ...(site ? [sitemap()] : [])],
  build: { format: 'directory' },
  redirects: { '/docs': '/docs/introduction/' },
  markdown: {
    processor: unified({ rehypePlugins: [rehypeDocs] }),
    shikiConfig: {
      themes: { light, dark },
      defaultColor: false,
      transformers: [codeBlocks],
    },
  },
});
