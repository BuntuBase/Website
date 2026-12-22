// Motion for the landing page: scroll-linked hero, the pinned story, pointer parallax,
// spotlight and tilt. Everything here is progressive: without it the page is complete.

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
const hero = document.querySelector<HTMLElement>('[data-hero]');
const scene = document.querySelector<HTMLElement>('[data-scene]');
const header = document.querySelector<HTMLElement>('.site-header');
const bar = document.querySelector<HTMLElement>('.read-progress');
const nightZones = Array.from(document.querySelectorAll<HTMLElement>('.night'));

type Typed = { line: HTMLElement; tx: HTMLElement; full: string; at: number; len: number };
let typed: Typed[] = [];
let timed: { el: Element; at: number }[] = [];
let steps: HTMLElement[] = [];
let lastP = -1;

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
}

let queued = false;
function frame() {
  queued = false;
  const y = scrollY;
  if (bar) {
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? clamp(y / max).toFixed(4) : 0})`;
  }
  if (hero) {
    const h = hero.offsetHeight;
    hero.style.setProperty('--hp', clamp(y / (h * 0.75)).toFixed(4));
    hero.style.setProperty('--sy', Math.min(y, h).toFixed(1));
  }
  if (header) {
    const probe = 30;
    const over = nightZones.some((z) => {
      const r = z.getBoundingClientRect();
      return r.top <= probe && r.bottom > probe;
    });
    header.toggleAttribute('data-night', over);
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

/* ------------------------------------------------- pointer: hero parallax */
if (hero && fine && !reduce) {
  const stage = hero.querySelector<HTMLElement>('[data-stage]');
  let tx = 0,
    ty = 0,
    cx = 0,
    cy = 0,
    gx = 0.72,
    gy = 0.3,
    tgx = 0.72,
    tgy = 0.3,
    raf = 0;
  const step = () => {
    cx += (tx - cx) * 0.085;
    cy += (ty - cy) * 0.085;
    gx += (tgx - gx) * 0.06;
    gy += (tgy - gy) * 0.06;
    stage?.style.setProperty('--mx', cx.toFixed(3));
    stage?.style.setProperty('--my', cy.toFixed(3));
    hero.style.setProperty('--gx', gx.toFixed(3));
    hero.style.setProperty('--gy', gy.toFixed(3));
    const moving = Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002 || Math.abs(tgx - gx) > 0.002 || Math.abs(tgy - gy) > 0.002;
    raf = moving ? requestAnimationFrame(step) : 0;
  };
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(step);
  };
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    tx = px * 2 - 1;
    ty = py * 2 - 1;
    tgx = px;
    tgy = py;
    kick();
  });
  hero.addEventListener('pointerleave', () => {
    tx = ty = 0;
    tgx = 0.72;
    tgy = 0.3;
    kick();
  });
}

/* ------------------------------------------- pointer: spotlight and tilt */
if (fine && !reduce) {
  document.querySelectorAll<HTMLElement>('[data-spot]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--x', `${e.clientX - r.left}px`);
      el.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
  });
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    const glare = el.querySelector<HTMLElement>('.device-glare');
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--tx', (px * 6).toFixed(2));
      el.style.setProperty('--ty', (py * -5).toFixed(2));
      glare?.style.setProperty('--mx', (px * 2).toFixed(2));
      glare?.style.setProperty('--my', (py * 2).toFixed(2));
    });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--tx', '0');
      el.style.setProperty('--ty', '0');
    });
  });
}
