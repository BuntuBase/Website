// BASE_PATH is the sub-path the site is served from, for example "/Website" on
// https://<org>.github.io/Website. Leave it unset when the site lives at a domain root.
const raw = (process.env.BASE_PATH ?? '').trim();

export const basePath = raw && raw !== '/' ? `/${raw.replace(/^\/+|\/+$/g, '')}` : '';
