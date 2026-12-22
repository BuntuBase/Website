// Motion for the landing page: reveal on scroll, the pinned story and the tile spotlight.
// Everything here is progressive: without it the page is complete.

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

/* ------------------------------------------------------------------ reveal */
const reveals = document.querySelectorAll<HTMLElement>('[data-reveal]');
document.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach((g) => {
  g.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el, i) => el.style.setProperty('--i', String(i % 4)));
});
if (reduce || !('IntersectionObserver' in window)) {
  reveals.forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.06 },
  );
  reveals.forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------ scroll loop */
const scene = document.querySelector<HTMLElement>('[data-scene]');
const bar = document.querySelector<HTMLElement>('.read-progress');

type Typed = { line: HTMLElement; tx: HTMLElement; full: string; at: number; len: number };
let typed: Typed[] = [];
let timed: { el: Element; at: number }[] = [];
let steps: HTMLElement[] = [];
let lastP = -1;
let setFlow: (p: number) => void = () => {};

if (scene) {
  if (reduce) {
    scene.classList.add('static');
  } else {
    timed = Array.from(scene.querySelectorAll<HTMLElement>('[data-at]')).map((el) => ({ el, at: parseFloat(el.dataset.at || '0') }));
    typed = Array.from(scene.querySelectorAll<HTMLElement>('.tl[data-type]')).flatMap((line) => {
      const tx = line.querySelector<HTMLElement>('.tx');
      if (!tx) return [];
      return [{ line, tx, full: tx.textContent || '', at: parseFloat(line.dataset.at || '0'), len: parseFloat(line.dataset.type || '0.1') }];
    });
    steps = Array.from(scene.querySelectorAll<HTMLElement>('.steps li'));
  }
}

function updateScene() {
  if (!scene || scene.classList.contains('static')) return;
  const r = scene.getBoundingClientRect();
  const total = scene.offsetHeight - innerHeight;
  if (total <= 0) return;
  const p = clamp(-r.top / total);
  if (Math.abs(p - lastP) < 0.0004) return;
  lastP = p;
  scene.style.setProperty('--p', p.toFixed(4));
  for (const t of timed) t.el.classList.toggle('on', p >= t.at);
  for (const t of typed) {
    const n = clamp((p - t.at) / t.len);
    t.tx.textContent = t.full.slice(0, Math.ceil(t.full.length * n));
    t.line.classList.toggle('typing', p >= t.at && n < 1);
  }
  const step = p < 0.34 ? 1 : p < 0.6 ? 2 : 3;
  scene.dataset.step = String(step);
  steps.forEach((li) => li.classList.toggle('is-active', li.dataset.step === String(step)));
  scene.toggleAttribute('data-live', p >= 0.8);
  setFlow(p);
}

/* ---------------------------------------------- request flow in the diagram */
// While the diagram is on screen, requests travel along its lines: out as blue packets, back as green ones.
// Every node that a packet reaches lights up. Which story plays depends on how far the scene has scrolled.
type Hop = { p: string; dir: 1 | -1; at: number; dur: number; to: string; from?: string; res: boolean };
type Story = { length: number; hops: Hop[]; caps: { at: number; text: string }[] };
type Step = [path: string, dir: 1 | -1, dur: number, to: string, res?: boolean, from?: string];

function story(requests: { cap: string; steps: Step[] }[], gap: number): Story {
  const hops: Hop[] = [];
  const caps: Story['caps'] = [];
  let t = 0;
  for (const r of requests) {
    caps.push({ at: t, text: r.cap });
    for (const [p, dir, dur, to, res = false, from] of r.steps) {
      hops.push({ p, dir, at: t, dur, to, from, res });
      t += dur + 0.12;
    }
    t += gap;
  }
  return { length: t, hops, caps };
}

const provision = story(
  [
    {
      cap: 'Create a project: the app queues a job and the worker creates the database and its roles.',
      steps: [
        ['wk', -1, 0.6, 'worker', false, 'app'],
        ['wp', 1, 0.8, 'pg'],
        ['wp', -1, 0.8, 'worker', true],
        ['wk', 1, 0.6, 'app', true],
      ],
    },
  ],
  0.9,
);
const requests = story(
  [
    {
      cap: 'GET /todos: the app checks the key and the rate limit in Redis, then asks Postgres.',
      steps: [
        ['cl', 1, 0.7, 'app', false, 'client'],
        ['rd', 1, 0.7, 'redis'],
        ['rd', -1, 0.7, 'app', true],
        ['pg', 1, 0.8, 'pg'],
        ['pg', -1, 0.8, 'app', true],
        ['cl', -1, 0.7, 'client', true],
      ],
    },
    {
      cap: 'Upload a file: the app writes it to RustFS.',
      steps: [
        ['cl', 1, 0.7, 'app', false, 'client'],
        ['s3', 1, 0.9, 's3'],
        ['s3', -1, 0.9, 'app', true],
        ['cl', -1, 0.7, 'client', true],
      ],
    },
    {
      cap: 'Call a function: the app hands the request to the sandboxed runner.',
      steps: [
        ['cl', 1, 0.7, 'app', false, 'client'],
        ['fn', 1, 0.5, 'runner'],
        ['fn', -1, 0.5, 'app', true],
        ['cl', -1, 0.7, 'client', true],
      ],
    },
  ],
  0.6,
);

const viz = scene?.querySelector<HTMLElement>('.viz') ?? null;
if (scene && viz && !reduce && !scene.classList.contains('static')) {
  const nodes = new Map(Array.from(viz.querySelectorAll<HTMLElement>('[data-n]')).map((el) => [el.dataset.n!, el]));
  const lines = new Map(Array.from(viz.querySelectorAll<SVGPathElement>('path[data-p]')).map((el) => [el.dataset.p!, el]));
  const lengths = new Map(Array.from(lines).map(([k, el]) => [k, el.getTotalLength()]));
  const layer = viz.querySelector<HTMLElement>('.viz-packets')!;
  const dots = Array.from(layer.querySelectorAll<HTMLElement>('.pk'));
  const cap = viz.querySelector<HTMLElement>('[data-cap]');
  const idle = cap?.textContent ?? '';
  const ease = (u: number) => u * u * (3 - 2 * u);

  let current: Story | null = null;
  let t0 = 0;
  let seen = false;
  let raf = 0;
  let hot = new Set<string>();
  let lastCap = '';

  const clear = () => {
    dots.forEach((d) => (d.style.opacity = '0'));
    nodes.forEach((n) => n.classList.remove('hot'));
    lines.forEach((l) => l.classList.remove('lit', 'lit-res'));
    hot = new Set();
    if (cap && lastCap) cap.textContent = idle;
    lastCap = '';
  };

  const tick = (now: number) => {
    raf = 0;
    if (!current || !seen) return;
    const t = ((now - t0) / 1000) % current.length;
    const nextHot = new Set<string>();
    let active: Hop | null = null;
    for (const h of current.hops) {
      if (t >= h.at && t < h.at + h.dur) active = h;
      if (h.from && t >= h.at && t < h.at + 0.6) nextHot.add(h.from);
      const arrived = h.at + h.dur;
      if (t >= arrived && t < arrived + 0.8) nextHot.add(h.to);
    }
    nodes.forEach((el, k) => {
      const on = nextHot.has(k);
      if (on !== hot.has(k)) el.classList.toggle('hot', on);
    });
    hot = nextHot;
    lines.forEach((el, k) => {
      el.classList.toggle('lit', !!active && active.p === k && !active.res);
      el.classList.toggle('lit-res', !!active && active.p === k && active.res);
    });
    if (active) {
      const el = lines.get(active.p)!;
      const len = lengths.get(active.p)!;
      const u = ease((t - active.at) / active.dur);
      layer.toggleAttribute('data-res', active.res);
      dots.forEach((d, i) => {
        const back = clamp(u - i * 0.07);
        const pt = el.getPointAtLength((active!.dir > 0 ? back : 1 - back) * len);
        d.style.left = `${pt.x}%`;
        d.style.top = `${pt.y}%`;
        d.style.opacity = String(clamp(1 - i * 0.28) * (u > 0.02 && u < 0.99 ? 1 : 0.5));
      });
    } else {
      dots.forEach((d) => (d.style.opacity = '0'));
    }
    let text = current.caps[0].text;
    for (const c of current.caps) if (t >= c.at) text = c.text;
    if (cap && text !== lastCap) {
      cap.textContent = text;
      lastCap = text;
    }
    raf = requestAnimationFrame(tick);
  };

  /** Called from the scroll loop with the scene progress. */
  setFlow = (p: number) => {
    const want = p < 0.4 ? null : p < 0.62 ? provision : requests;
    if (want !== current) {
      current = want;
      t0 = performance.now();
      clear();
    }
    if (current && seen && !raf) raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(
    ([e]) => {
      seen = e.isIntersecting;
      if (!seen) clear();
      else if (current && !raf) raf = requestAnimationFrame(tick);
    },
    { threshold: 0.2 },
  ).observe(viz);
}

let queued = false;
function frame() {
  queued = false;
  const y = scrollY;
  root.toggleAttribute('data-top', y < 8);
  if (bar) {
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? clamp(y / max).toFixed(4) : 0})`;
  }
  updateScene();
}
function queue() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(frame);
  }
}
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', () => {
  lastP = -1;
  queue();
});
frame();

/* ------------------------------------------------ pointer: tile spotlight */
if (fine && !reduce) {
  document.querySelectorAll<HTMLElement>('[data-spot]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--x', `${e.clientX - r.left}px`);
      el.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
  });
}
