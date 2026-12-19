/* Page-wide effects: the intro (birth of the sun), the parallax star sky, heading "decode"
   animations, scroll reveals and the panel spotlight.
   Every effect is skipped or reduced to a still state under prefers-reduced-motion. */
import { reduced, finePointer, rng, LAYERS } from './util.js';
import { GLYPHS } from './space3d.js';

const BOOT_KEY = 'cosmos-booted';
const COLLAPSE_SECONDS = 2.6;   // glyphs falling into the core; the universe's own bang follows
const SWARM = 420;              // number of code glyphs in the collapsing cloud
const SPIN = 2.4;               // radians each glyph turns on its way in (gives the spiral)
const SWARM_COLORS = [...LAYERS.map((l) => l.color), '#eef1ff', '#ffd7a1'];

/** One cloud of code glyphs, scattered around the screen centre (seeded: same cloud every visit). */
function makeSwarm() {
  const R = rng(11);
  return Array.from({ length: SWARM }, () => ({
    a: R() * Math.PI * 2,
    r: 0.35 + R() * 0.75,          // start radius, as a fraction of the half-diagonal
    delay: R() * 0.35,              // fraction of the collapse before this glyph starts moving
    size: 9 + R() * 9,
    ch: GLYPHS[(R() * GLYPHS.length) | 0],
    color: SWARM_COLORS[(R() * SWARM_COLORS.length) | 0],
  }));
}

/**
 * Intro, once per browser session: code glyphs in the four galaxy colours spiral into one point of
 * light, then onBang() lets the universe explode out of it (universe.bang()), so the intro's last
 * frame is the page's first. Skip with a click, a key or the button.
 */
export function boot(el, { onBang }) {
  let seen = false;
  try { seen = sessionStorage.getItem(BOOT_KEY) === '1'; } catch { /* storage blocked: just play it */ }
  if (reduced || seen) { el.remove(); onBang(true); return; }

  const canvas = el.querySelector('.boot-canvas');
  const ctx = canvas.getContext('2d');
  const swarm = makeSwarm();
  let w = 0, h = 0, raf = 0, guard = 0, done = false;
  const t0 = performance.now();

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const draw = (t) => {
    const p = Math.min(1, (t - t0) / 1000 / COLLAPSE_SECONDS);
    const cx = w / 2, cy = h / 2, reach = Math.hypot(cx, cy);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const s of swarm) {
      const q = Math.max(0, (p - s.delay) / (1 - s.delay));
      const e = q * q * q;                                    // slow start, falls in fast at the end
      const r = s.r * reach * (1 - e), a = s.a + e * SPIN;
      ctx.globalAlpha = Math.min(1, p * 5) * (0.5 + 0.5 * e) * (1 - e * 0.5);
      ctx.fillStyle = s.color;
      ctx.font = `600 ${(s.size * (1 - e * 0.6)).toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.fillText(s.ch, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    el.style.setProperty('--core', (1 + p * p * 3).toFixed(3)); // the core swells as matter falls in
    if (p >= 1) finish(); else raf = requestAnimationFrame(draw);
  };
  function finish() {
    if (done) return;
    done = true; cancelAnimationFrame(raf); clearTimeout(guard);
    try { sessionStorage.setItem(BOOT_KEY, '1'); } catch { /* ignore */ }
    el.classList.add('bang');
    onBang(false);
    setTimeout(() => el.remove(), 900);
    removeEventListener('keydown', finish);
    removeEventListener('resize', resize);
  }

  el.querySelector('[data-skip]').addEventListener('click', finish);
  el.addEventListener('pointerdown', finish);
  addEventListener('keydown', finish);
  addEventListener('resize', resize);
  resize();
  raf = requestAnimationFrame(draw);
  // animation frames stop in background tabs: a timer guarantees the intro still ends on time
  guard = setTimeout(finish, COLLAPSE_SECONDS * 1000 + 300);
}

/** Fixed background: three layers of stars moving at different depths while scrolling. */
export function sky(canvas) {
  const ctx = canvas.getContext('2d');
  const R = rng(7);
  const layers = [
    { n: 260, speed: 0.04, size: 0.8, alpha: 0.5 },
    { n: 120, speed: 0.1, size: 1.2, alpha: 0.7 },
    { n: 40, speed: 0.22, size: 1.8, alpha: 0.95 },
  ].map((L) => ({ ...L, pts: Array.from({ length: L.n }, () => [R(), R(), 0.4 + R() * 0.6]) }));
  let w = 0, h = 0, raf = 0;
  const draw = () => {
    raf = 0;
    ctx.clearRect(0, 0, w, h);
    for (const L of layers) {
      const off = (scrollY * L.speed) % h;
      for (const [x, y, a] of L.pts) {
        let py = y * h - off; if (py < 0) py += h;
        ctx.globalAlpha = L.alpha * a;
        ctx.fillStyle = a > 0.93 ? '#ffd9a8' : a > 0.86 ? '#a9c4ff' : '#e9edff';
        ctx.fillRect(x * w, py, L.size, L.size);
      }
    }
    ctx.globalAlpha = 1;
  };
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  addEventListener('resize', resize);
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
  resize();
}

/** Text decodes from random glyphs into the real words. */
function scramble(el) {
  if (reduced || !el) return;
  const final = el.dataset.text || el.textContent;
  el.dataset.text = final;
  el.setAttribute('aria-label', final);
  const t0 = performance.now(), dur = 380 + final.length * 22;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    const cut = Math.floor(p * final.length);
    el.textContent = final.slice(0, cut) + [...final.slice(cut)].map((c) =>
      c === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
    if (p < 1) requestAnimationFrame(step); else el.textContent = final;
  };
  requestAnimationFrame(step);
}

const revealIO = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    if (e.target.matches('[data-scramble]')) scramble(e.target);
    revealIO.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -8% 0px' }) : null;

/** Fades/raises .reveal elements and decodes [data-scramble] headings when they scroll in. */
export function observeReveals(root = document) {
  root.querySelectorAll('.reveal:not(.in), [data-scramble]:not(.in)').forEach((el) => {
    if (!revealIO || reduced) el.classList.add('in'); else revealIO.observe(el);
  });
}

/** A soft light that follows the pointer over panels. */
export function spotlight() {
  if (!finePointer) return;
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.const, .chan, .directives li, .panel');
    if (!card) return;
    const b = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - b.left}px`);
    card.style.setProperty('--my', `${e.clientY - b.top}px`);
  }, { passive: true });
}
