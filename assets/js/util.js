/* Shared helpers used by every module: escaping, URL checks, motion/pointer preferences,
   the four fields (one galaxy each) and a seeded random generator. */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

/** Returns the URL only when it is https, otherwise an empty string (blocks javascript:, data:, http:). */
export const safeUrl = (u) => (/^https:\/\//i.test(u || '') ? u : '');

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(hover:hover) and (pointer:fine)').matches;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Each field is a galaxy around the sun; its programs are the planets inside it. */
export const LAYERS = [
  { id: 'ai', name: 'AI', star: 'NEURA', color: '#ffc65c' },
  { id: 'web', name: 'WEB', star: 'HYPERION', color: '#5ce1ff' },
  { id: 'desktop', name: 'DESKTOP', star: 'KERNEL', color: '#7dffb0' },
  { id: 'mobile', name: 'MOBILE', star: 'PULSAR', color: '#ff7ad9' },
];
export const layerOf = (id) => LAYERS.find((l) => l.id === id);

/** "TypeScript ≈ 840 KB" -> 840. Returns null when the size is not given. */
export function codeKB(dim) {
  const m = /([\d.]+)\s*KB/i.exec(dim || '');
  return m ? parseFloat(m[1]) : null;
}

/** Small, fast deterministic PRNG so the universe looks the same on every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable hash of a string, used to seed per-project randomness. */
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
