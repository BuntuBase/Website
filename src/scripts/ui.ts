// Theme toggle, copy buttons and the search palette. No framework: the pages are static.

const root = document.documentElement;

/* ---- theme ---- */
document.addEventListener('click', (e) => {
  const btn = (e.target as Element).closest('[data-theme-toggle]');
  if (!btn) return;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('bb-theme', next);
  } catch {}
});

/* ---- copy ---- */
document.addEventListener('click', async (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('[data-copy]');
  if (!btn) return;
  const explicit = btn.dataset.copy;
  const code = btn.closest('.code')?.querySelector('pre');
  const value = explicit || code?.textContent?.replace(/\n$/, '') || '';
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = value;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  const label = btn.textContent;
  btn.dataset.done = '';
  btn.textContent = 'Copied';
  setTimeout(() => {
    delete btn.dataset.done;
    btn.textContent = label;
  }, 1600);
});

/* ---- search (Pagefind index, built after astro build) ---- */
const dialog = document.getElementById('search-palette') as HTMLDialogElement | null;
const input = document.getElementById('search-input') as HTMLInputElement | null;
const list = document.getElementById('search-results') as HTMLUListElement | null;
const empty = document.getElementById('search-empty') as HTMLParagraphElement | null;
const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

type Hit = { url: string; title: string; excerpt: string };
let pagefind: any;
let timer: number | undefined;
let selected = -1;

async function load() {
  if (pagefind) return pagefind;
  try {
    pagefind = await import(/* @vite-ignore */ `${base}/pagefind/pagefind.js`);
    await pagefind.options({ baseUrl: `${base}/` });
  } catch {
    pagefind = null;
  }
  return pagefind;
}

function show(hits: Hit[], message?: string) {
  if (!list || !empty) return;
  list.replaceChildren();
  selected = -1;
  if (message) {
    empty.hidden = false;
    empty.textContent = message;
    return;
  }
  empty.hidden = true;
  for (const h of hits) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = h.url;
    a.setAttribute('role', 'option');
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = h.title;
    const s = document.createElement('span');
    s.className = 's';
    s.innerHTML = h.excerpt; // Pagefind returns escaped text with <mark> only
    a.append(t, s);
    li.append(a);
    list.append(li);
  }
}

async function run(q: string) {
  if (!q.trim()) return show([], 'Type to search the documentation.');
  const pf = await load();
  if (!pf) return show([], 'Search is built with the site. Run "npm run build" and then "npm run preview" to try it.');
  const search = await pf.search(q);
  const data = await Promise.all(search.results.slice(0, 8).map((r: any) => r.data()));
  if (!data.length) return show([], `No results for "${q}".`);
  show(data.map((d: any) => ({ url: d.url, title: d.meta?.title ?? d.url, excerpt: d.excerpt })));
}

function move(delta: number) {
  const items = [...(list?.querySelectorAll<HTMLAnchorElement>('a') ?? [])];
  if (!items.length) return;
  selected = (selected + delta + items.length) % items.length;
  items.forEach((a, i) => a.setAttribute('aria-selected', String(i === selected)));
  items[selected].scrollIntoView({ block: 'nearest' });
}

function open() {
  if (!dialog || !input) return;
  if (!dialog.open) dialog.showModal();
  input.select();
  void run(input.value);
}

document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('[data-search-open]')) open();
  if (e.target === dialog) dialog?.close(); // click on the backdrop
});
document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable;
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
    e.preventDefault();
    open();
  }
});
input?.addEventListener('input', () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => run(input.value), 120);
});
input?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') (e.preventDefault(), move(1));
  else if (e.key === 'ArrowUp') (e.preventDefault(), move(-1));
  else if (e.key === 'Enter') {
    const items = list?.querySelectorAll<HTMLAnchorElement>('a');
    const target = items?.[Math.max(selected, 0)];
    if (target) location.href = target.href;
  }
});
