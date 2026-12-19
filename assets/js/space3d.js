/* A tiny hand-written 3D engine for Canvas 2D: an orbit camera with perspective projection,
   a render stage that only animates while visible, and a glyph atlas so thousands of
   code characters can be drawn per frame with drawImage instead of fillText. */
import { reduced } from './util.js';

export class Camera {
  constructor({ yaw = 0, pitch = 0.5, dist = 900, fov = 760 } = {}) {
    Object.assign(this, { yaw, pitch, dist, fov });
    this.target = { x: 0, y: 0, z: 0 };
    this.ox = 0.5; this.oy = 0.5; // where the target lands on screen, as a fraction of the canvas
    this.update();
  }
  /** Caches sin/cos once per frame; call after changing yaw or pitch. */
  update() {
    this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw);
    this.cp = Math.cos(this.pitch); this.sp = Math.sin(this.pitch);
  }
  /** World point -> screen. Writes into `out` (no allocation) and returns false when behind the camera. */
  project(x, y, z, w, h, out) {
    x -= this.target.x; y -= this.target.y; z -= this.target.z;
    const x1 = x * this.cy - z * this.sy;
    const z1 = x * this.sy + z * this.cy;
    const y2 = y * this.cp - z1 * this.sp;
    const z2 = y * this.sp + z1 * this.cp + this.dist;
    if (z2 < 20) return false;
    const s = this.fov / z2;
    out.x = w * this.ox + x1 * s;
    out.y = h * this.oy - y2 * s;
    out.s = s;
    out.z = z2;
    return true;
  }
}

/**
 * Sizes a canvas to its box (capped device-pixel ratio) and runs onFrame in requestAnimationFrame
 * only while the canvas is on screen and the tab is visible. With reduced motion it never loops:
 * invalidate() draws one still frame instead.
 */
export function createStage(canvas, { onFrame, onResize, maxDpr = 1.75 }) {
  const ctx = canvas.getContext('2d');
  const st = { ctx, w: 0, h: 0, running: false, visible: false };
  let raf = 0, last = 0, pending = 0;

  const draw = (t, dt) => onFrame(ctx, st.w, st.h, dt, t / 1000);
  function frame(t) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    draw(t, dt);
    if (st.running) raf = requestAnimationFrame(frame);
  }
  function sync() {
    const should = st.visible && !document.hidden && !reduced;
    if (should && !st.running) { st.running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!should && st.running) { st.running = false; cancelAnimationFrame(raf); raf = 0; }
  }
  st.invalidate = () => {
    if (st.running || pending) return;
    pending = requestAnimationFrame((t) => { pending = 0; draw(t, 0); });
  };
  st.resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, maxDpr);
    st.w = r.width; st.h = r.height;
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize?.(st.w, st.h);
    st.invalidate();
  };

  new ResizeObserver(st.resize).observe(canvas);
  new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; sync(); st.invalidate(); }, { rootMargin: '80px' }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  st.resize();
  return st;
}

/** Characters the universe is made of. */
export const GLYPHS = '{}[]()<>=+-*/;:&|!?#$%01λ_.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const glyphIndex = (ch) => { const i = GLYPHS.indexOf(ch); return i < 0 ? 0 : i; };

/** Pre-renders every glyph once per colour into one sprite sheet; draw() stamps one centred. */
export function createAtlas(colors, cell = 32) {
  const cols = GLYPHS.length;
  const cv = document.createElement('canvas');
  cv.width = cols * cell; cv.height = colors.length * cell;
  const c = cv.getContext('2d');
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `600 ${Math.round(cell * 0.62)}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
  colors.forEach((col, row) => {
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = cell * 0.28;
    for (let i = 0; i < cols; i++) c.fillText(GLYPHS[i], i * cell + cell / 2, row * cell + cell / 2 + 1);
  });
  return {
    draw(ctx, gi, ci, x, y, size) {
      ctx.drawImage(cv, gi * cell, ci * cell, cell, cell, x - size / 2, y - size / 2, size, size);
    },
  };
}
