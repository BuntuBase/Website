// The docs sidebar. Order here is the reading order (and the previous/next links).
// Page titles come from each page's frontmatter; a string is a slug under src/content/docs.
export type NavItem = string | { heading: string };
export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const nav: NavGroup[] = [
  { title: 'Start', items: ['introduction', 'quickstart', 'concepts'] },
  {
    title: 'Self-hosting',
    items: [
      'self-hosting/install',
      'self-hosting/configuration',
      'self-hosting/reverse-proxy',
      'self-hosting/dokploy',
      'self-hosting/operations',
      'self-hosting/bare-metal',
      'self-hosting/troubleshooting',
      'self-hosting/upgrade-postgres',
    ],
  },
  {
    title: 'Guides',
    items: [
      'guides/database',
      'guides/authentication',
      'guides/social-login',
      'guides/mfa-passkeys',
      'guides/auth-hooks',
      'guides/storage',
      'guides/edge-functions',
      'guides/cron-jobs',
      'guides/realtime',
      'guides/backups',
      'guides/mcp',
      'guides/organizations',
      'guides/monitoring',
    ],
  },
  {
    title: 'JavaScript SDK',
    items: [
      'sdk/overview',
      'sdk/auth',
      'sdk/data',
      'sdk/storage',
      'sdk/functions',
      'sdk/realtime',
      { heading: 'Server-side rendering' },
      'sdk/ssr',
      'sdk/nextjs',
      'sdk/nuxt',
      'sdk/sveltekit',
      'sdk/remix',
    ],
  },
  {
    title: 'Command line',
    items: ['cli/overview', 'cli/migrations', 'cli/db-diff', 'cli/types', 'cli/functions', 'cli/cron', 'cli/init'],
  },
  {
    title: 'API reference',
    items: ['api/overview', 'api/platform', 'api/auth', 'api/rest', 'api/storage', 'api/realtime', 'api/functions', 'api/cron', 'api/ops'],
  },
  { title: 'About', items: ['architecture', 'status'] },
];

export const order: string[] = nav.flatMap((g) => g.items.filter((i): i is string => typeof i === 'string'));
