import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import { light, dark } from './src/lib/shiki-theme.mjs';
import { codeBlocks } from './src/lib/code-blocks.mjs';
import rehypeDocs from './src/lib/rehype-docs.mjs';
import { basePath } from './src/lib/base.mjs';

// SITE_URL (origin only) turns on canonical links and a sitemap.
// BASE_PATH is the sub-path when the site is not served from a domain root.
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  base: basePath || '/',
  integrations: [mdx(), ...(site ? [sitemap()] : [])],
  build: { format: 'directory' },
  redirects: { '/docs': `${basePath}/docs/introduction/` },
  markdown: {
    processor: unified({ rehypePlugins: [rehypeDocs] }),
    shikiConfig: {
      themes: { light, dark },
      defaultColor: false,
      transformers: [codeBlocks],
    },
  },
});
