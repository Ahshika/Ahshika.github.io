/* The landing universe.
   Level 1 — a giant sun carries the name and a short introduction; four spiral galaxies surround it,
             one per field (AI, Web, Desktop, Mobile). Their programs already glow inside as tiny planets.
   Level 2 — choosing a galaxy flies the camera into it; its planets (the programs) appear, each
             surface written in the program's own tech stack, with one moon per ~30 automated tests.
   Level 3 — choosing a planet opens its file (the project card) beside it.
   Galaxy and planet names are real <button>s that follow the 3D scene, so everything works
   with a keyboard and a screen reader; the canvas itself is decorative (aria-hidden). */
import { Camera, createStage, createAtlas, glyphIndex, GLYPHS } from './space3d.js';
import { LAYERS, codeKB, clamp, lerp, rng, hash, reduced, esc } from './util.js';
import { store, testsOf } from './data.js';
import { projectBody } from './cards.js';

const FOV = 1000;                                   // with dist = FOV, one world unit = one CSS pixel
const FLARE = 5, SPOT = 6;                          // extra atlas rows after the four layer colours
const ATLAS = ['#eef1ff', ...LAYERS.map((l) => l.color), '#ffd9a0', '#9a3208'];
const SLOT = { ai: [-1, -1], web: [1, -1], desktop: [-1, 1], mobile: [1, 1] }; // screen quadrant of each galaxy
const SUN_GLYPHS = [...'AHMEDHASSANMOSTAFA{}()=>;λ01'].map(glyphIndex);
const BANG_SECONDS = 2.2;

/** Evenly spread points on a unit sphere (Fibonacci lattice); used for the sun and every planet. */
function sphere(n) {
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const yk = 1 - ((k + 0.5) / n) * 2, rk = Math.sqrt(1 - yk * yk), th = k * 2.399963;
    x[k] = Math.cos(th) * rk; y[k] = yk; z[k] = Math.sin(th) * rk;
  }
  return { x, y, z, n };
}

export function initUniverse({ canvas, copy, gxBox, plBox, back, title, panel }) {
  const cam = new Camera({ pitch: 0, dist: FOV, fov: FOV, yaw: 0 });
  const atlas = createAtlas(ATLAS, 28);
  const out = { x: 0, y: 0, s: 0, z: 0 }, v = { x: 0, y: 0, z: 0 };
  const panelBody = panel.querySelector('.panel-body');
  const sun = sphere(380);
  const R0 = rng(1987);
  const corona = Array.from({ length: 170 }, (_, i) => ({ th: i * 2.399963, ph: R0(), sp: 0.08 + R0() * 0.1, g: SUN_GLYPHS[i % SUN_GLYPHS.length] }));

  let W = 0, H = 0, mobile = false, Rs = 220;
  let galaxies = [], level = 'universe', open = null, focus = null, hoverG = null, hoverP = null;
  let time = 0, zoomT = 0, bang = reduced ? 1 : 0, banging = false;
  // Planets orbit on their own clock: it stops while a planet is pointed at or open,
  // so names never slide away from under the pointer.
  let orbitT = 0, orbitRate = 1;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  // ---- construction ------------------------------------------------------------------------
  function buildGalaxies() {
    const dense = innerWidth >= 760;
    galaxies = LAYERS.map((L, li) => {
      const R = rng(hash('galaxy-' + L.id));
      const projects = store.projects.filter((p) => p.layer === L.id);
      const chars = [...(projects.flatMap((p) => p.stack).join('') || L.name)].filter((c) => GLYPHS.includes(c));
      const n = dense ? 720 : 420, arms = li % 2 ? 2 : 3;
      const r = new Float32Array(n), a0 = new Float32Array(n), y = new Float32Array(n), spd = new Float32Array(n);
      const g = new Uint8Array(n), c = new Uint8Array(n), sz = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = Math.pow(R(), 0.6);
        r[i] = 0.05 + t * 0.95;
        a0[i] = (i % arms) * (Math.PI * 2 / arms) + t * 3.8 + (R() - 0.5) * (0.5 + t * 0.6);
        y[i] = (R() + R() + R() - 1.5) * 0.07 * (1 - t * 0.7);
        spd[i] = 0.5 / Math.sqrt(r[i] + 0.05);
        g[i] = glyphIndex(chars[(i * 7) % chars.length] || '0');
        c[i] = t < 0.14 ? FLARE : R() < 0.18 ? 0 : li + 1;
        sz[i] = 7 + R() * 6;
      }
      const planets = projects.map((p, j) => {
        const P = rng(hash(p.id)), kb = codeKB(p.dim), tests = testsOf(p);
        const surf = [...(p.stack.join('') + p.name)].filter((ch) => GLYPHS.includes(ch)).map(glyphIndex);
        return {
          p, ro: projects.length > 1 ? 0.3 + j * (0.62 / (projects.length - 1)) : 0.55,
          rp: kb ? clamp(0.05 + Math.sqrt(kb) * 0.0022, 0.05, 0.12) : 0.07,
          ph: P() * Math.PI * 2, w: 0.25 / Math.sqrt(0.3 + j * 0.1), spin: P() * 6,
          moons: tests ? clamp(Math.ceil(tests / 30), 1, 5) : 0, surf: surf.length ? surf : [0],
          wx: 0, wy: 0, wz: 0, sx: -1e4, sy: -1e4, sr: 0, sz: 0,
        };
      });
      return {
        L, li, n, r, a0, y, spd, g, c, sz, planets, ci: li + 1,
        tilt: 0.95 + (R() - 0.5) * 0.3, roll: (R() - 0.5) * 0.9, x: 0, y0: 0, z: 0, R: 120, sx: 0, sy: 0, gs: 0,
      };
    });
    galaxies.forEach((g) => { g.ct = Math.cos(g.tilt); g.st = Math.sin(g.tilt); g.cr = Math.cos(g.roll); g.sr = Math.sin(g.roll); });
    renderGalaxyButtons();
    if (W) layout(W, H);
  }

  /** Places the sun and the galaxies for the current viewport (world units = CSS px at rest). */
  function layout(w, h) {
    W = w; H = h; mobile = w < 760;
    const m = Math.min(w, h);
    Rs = mobile ? Math.min(w * 0.46, h * 0.235) : clamp(Math.min(m * 0.31, w * 0.22), 150, 330);
    const Rg = mobile ? Math.min(w * 0.2, h * 0.1) : clamp(m * 0.15, 80, 175);
    galaxies.forEach((g) => {
      const [sx, sy] = SLOT[g.L.id];
      g.R = Rg;
      if (mobile) { g.x = sx * w * 0.24; g.y0 = -sy * (Rs + Rg * 0.95 + 8); }
      else {
        g.x = sx * Math.min(w * 0.34, Rs + Rg + w * 0.16);
        // short windows: lift the lower pair so their names clear the readouts line at the bottom
        g.y0 = -sy * h * (sy > 0 && h < 760 ? 0.2 : 0.25);
      }
      g.z = sx * sy * 50;
    });
    copy.style.setProperty('--rs', Rs + 'px');
  }

  /** Galaxy-local point (units of the galaxy radius) -> world, through the galaxy's tilt and roll. */
  function gpoint(g, lx, ly, lz, k) {
    const x = lx * g.R, y = ly * g.R, z = lz * g.R;
    const y1 = y * g.ct - z * g.st, z1 = y * g.st + z * g.ct;
    v.x = g.x * k + x * g.cr - y1 * g.sr;
    v.y = g.y0 * k + x * g.sr + y1 * g.cr;
    v.z = g.z * k + z1;
    return v;
  }

  // ---- drawing -----------------------------------------------------------------------------
  function drawGalaxy(ctx, w, h, g, k, alpha) {
    if (cam.project(g.x * k, g.y0 * k, g.z * k, w, h, out)) { g.sx = out.x; g.sy = out.y; g.gs = g.R * out.s; }
    if (alpha < 0.02) return;
    const boost = g === hoverG ? 1.35 : 1, scale = Math.sqrt(g.R / 135);
    for (let i = 0; i < g.n; i++) {
      const a = g.a0[i] + time * g.spd[i] * 0.15, rr = g.r[i] * k;
      gpoint(g, Math.cos(a) * rr, g.y[i] * k, Math.sin(a) * rr, k);
      if (!cam.project(v.x, v.y, v.z, w, h, out)) continue;
      const s = Math.min(18, g.sz[i] * scale * out.s * (g === hoverG ? 1.12 : 1));
      if (s < 1.2 || out.x < -20 || out.y < -20 || out.x > w + 20 || out.y > h + 20) continue;
      ctx.globalAlpha = Math.min(1, alpha * boost * (0.45 + 0.55 * (1 - g.r[i] * 0.6)));
      atlas.draw(ctx, g.g[i], g.c[i], out.x, out.y, s);
    }
    // the galaxy's bright core
    if (cam.project(g.x * k, g.y0 * k, g.z * k, w, h, out)) {
      const cr = g.R * out.s * 0.5;
      const gr = ctx.createRadialGradient(out.x, out.y, 0, out.x, out.y, cr);
      gr.addColorStop(0, 'rgba(255,230,190,.55)'); gr.addColorStop(0.35, g.L.color + '44'); gr.addColorStop(1, g.L.color + '00');
      ctx.globalAlpha = alpha * boost; ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(out.x, out.y, cr, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawSun(ctx, w, h, k, alpha) {
    copy.classList.toggle('away', alpha < 0.35);
    if (!cam.project(0, 0, 0, w, h, out)) return;
    const R = Rs * out.s * (0.12 + 0.88 * k), sx = out.x, sy = out.y;
    copy.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%) scale(${(R / Rs).toFixed(4)})`;
    copy.style.opacity = (alpha * clamp((k - 0.6) / 0.4, 0, 1)).toFixed(3);
    if (alpha < 0.02) return;
    // halo
    ctx.globalCompositeOperation = 'lighter';
    let gr = ctx.createRadialGradient(sx, sy, R * 0.8, sx, sy, R * 2.3);
    gr.addColorStop(0, 'rgba(255,170,80,.42)'); gr.addColorStop(0.4, 'rgba(255,120,60,.12)'); gr.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = gr; ctx.fillRect(sx - R * 2.3, sy - R * 2.3, R * 4.6, R * 4.6);
    // corona: glyphs of the name and of code, streaming out of the surface
    for (const c of corona) {
      const life = (time * c.sp + c.ph) % 1, a = c.th + time * 0.02;
      const d = R * (1.01 + life * 0.62);
      ctx.globalAlpha = alpha * (1 - life) * 0.85;
      atlas.draw(ctx, c.g, FLARE, sx + Math.cos(a) * d, sy + Math.sin(a) * d, Math.max(5, R * 0.06 * (1.2 - life * 0.6)));
    }
    ctx.globalCompositeOperation = 'source-over';
    // body
    gr = ctx.createRadialGradient(sx - R * 0.25, sy - R * 0.3, R * 0.05, sx, sy, R);
    gr.addColorStop(0, '#fff8e8'); gr.addColorStop(0.45, '#ffe2a6'); gr.addColorStop(0.78, '#ffb35c'); gr.addColorStop(1, '#ff7a32');
    ctx.globalAlpha = alpha; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.fill();
    // surface written in code (front hemisphere only), turning slowly
    const rot = time * 0.06, cs = Math.cos(rot), sn = Math.sin(rot), gs = (R * 3.9) / Math.sqrt(sun.n);
    for (let i = 0; i < sun.n; i++) {
      const z = sun.x[i] * sn + sun.z[i] * cs;
      if (z > 0) continue;                                    // back side
      const x = sun.x[i] * cs - sun.z[i] * sn;
      ctx.globalAlpha = alpha * 0.09 * -z;           // faint: the name written on top must stay readable
      atlas.draw(ctx, SUN_GLYPHS[i % SUN_GLYPHS.length], SPOT, sx + x * R, sy - sun.y[i] * R, gs);
    }
    // limb darkening + rim light
    gr = ctx.createRadialGradient(sx, sy, R * 0.7, sx, sy, R);
    gr.addColorStop(0, 'rgba(160,40,0,0)'); gr.addColorStop(1, 'rgba(160,40,0,.38)');
    ctx.globalAlpha = alpha; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,236,190,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawPlanets(ctx, w, h, g, k, alpha, detailed) {
    const list = g.planets;
    for (const pl of list) {
      const a = pl.ph + orbitT * pl.w * 0.3;
      gpoint(g, Math.cos(a) * pl.ro * k, 0, Math.sin(a) * pl.ro * k, k);
      pl.wx = v.x; pl.wy = v.y; pl.wz = v.z; pl.spin += 0.004;
      pl.sr = 0;
      if (!cam.project(pl.wx, pl.wy, pl.wz, w, h, out)) continue;
      pl.sx = out.x; pl.sy = out.y; pl.sz = out.z; pl.sr = pl.rp * g.R * out.s;
    }
    if (alpha < 0.02) return;
    if (!detailed) {                                   // from afar: glowing points inside the galaxy
      ctx.globalCompositeOperation = 'lighter';
      for (const pl of list) {
        if (!pl.sr) continue;
        ctx.globalAlpha = alpha; ctx.fillStyle = '#fff';
        ctx.shadowColor = g.L.color; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(pl.sx, pl.sy, Math.max(1.6, pl.sr * 0.5), 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      return;
    }
    list.slice().sort((a, b) => b.sz - a.sz).forEach((pl) => drawPlanet(ctx, w, h, g, pl, alpha));
  }

  function drawPlanet(ctx, w, h, g, pl, alpha) {
    if (!pl.sr) return;
    const col = g.L.color, rad = pl.rp * g.R, sx = pl.sx, sy = pl.sy, pr = pl.sr, cz = pl.sz;
    ctx.globalAlpha = alpha;
    const gr = ctx.createRadialGradient(sx - pr * 0.4, sy - pr * 0.4, pr * 0.1, sx, sy, pr);
    gr.addColorStop(0, col + '66'); gr.addColorStop(0.7, '#0a0d1f'); gr.addColorStop(1, '#05060f');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, pr, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const n = clamp(Math.round(pr * 2.6), 40, 200), step = Math.max(1, Math.floor(sun.n / n));
    const c = Math.cos(pl.spin), s = Math.sin(pl.spin), gs = Math.min(16, (rad * 3.9) / Math.sqrt(sun.n / step) * (pr / rad));
    for (let i = 0; i < sun.n; i += step) {           // reuse the sun's lattice, thinned to the planet's size
      const lx = (sun.x[i] * c - sun.z[i] * s) * rad, lz = (sun.x[i] * s + sun.z[i] * c) * rad;
      if (!cam.project(pl.wx + lx, pl.wy + sun.y[i] * rad, pl.wz + lz, w, h, out)) continue;
      ctx.globalAlpha = alpha * (out.z < cz ? 0.95 : 0.1);
      atlas.draw(ctx, pl.surf[i % pl.surf.length], g.ci, out.x, out.y, gs);
    }
    ctx.fillStyle = '#e8ecff';
    for (let m = 0; m < pl.moons; m++) {               // moons = test suites
      const a = time * (1.3 - m * 0.15) + m * 2.1, mr = rad * (1.5 + m * 0.35);
      if (!cam.project(pl.wx + Math.cos(a) * mr, pl.wy + Math.sin(a) * mr * 0.35, pl.wz + Math.sin(a) * mr, w, h, out)) continue;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath(); ctx.arc(out.x, out.y, Math.max(1.2, rad * 0.09 * out.s), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (pl === hoverP || pl === focus) {               // selection brackets
      const R = pr + 8, t = 7;
      ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath();
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.moveTo(sx + dx * R, sy + dy * (R - t)); ctx.lineTo(sx + dx * R, sy + dy * R); ctx.lineTo(sx + dx * (R - t), sy + dy * R);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function moveCamera(w, h, dt) {
    const f = dt === 0 ? 1 : Math.min(1, dt * 2.2);
    zoomT += ((open ? 1 : 0) - zoomT) * f;
    const pf = dt === 0 ? 1 : Math.min(1, dt * 3);
    ptr.x += (ptr.tx - ptr.x) * pf; ptr.y += (ptr.ty - ptr.y) * pf;
    const t = open ? { x: open.x, y: open.y0, z: open.z } : { x: 0, y: 0, z: 0 };
    cam.target.x = lerp(cam.target.x, t.x, f); cam.target.y = lerp(cam.target.y, t.y, f); cam.target.z = lerp(cam.target.z, t.z, f);
    const span = mobile ? w : Math.min(w, h);
    cam.dist = lerp(cam.dist, open ? (FOV * open.R) / (0.4 * span) : FOV, f);
    cam.yaw = lerp(cam.yaw, ptr.x * (open ? 0.3 : 0.12), f);
    cam.pitch = lerp(cam.pitch, (open ? 0.4 : 0) + ptr.y * 0.08, f);
    const side = w > 760, panelOpen = !!focus;
    cam.ox = lerp(cam.ox, panelOpen && side ? clamp((w - panel.offsetWidth - 40) / 2 / w, 0.2, 0.5) : 0.5, f);
    cam.oy = lerp(cam.oy, panelOpen && !side ? 0.2 : mobile ? 0.47 : 0.52, f);
    cam.update();
  }

  function placeLabels() {
    const showG = zoomT < 0.4 && bang > 0.85;
    gxBox.classList.toggle('show', showG);
    gxBox.inert = !!open;
    galaxies.forEach((g) => {
      const b = g.btn; if (!b) return;
      const half = b.offsetWidth / 2 + 6; // keep the whole button on screen
      const x = clamp(g.sx, half, W - half);
      b.style.transform = `translate(${x.toFixed(1)}px, ${(g.sy + g.gs * (mobile ? 0.5 : 0.62) + 6).toFixed(1)}px) translate(-50%, 0)`;
      b.classList.toggle('hot', g === hoverG);
    });
    const showP = !!open && zoomT > 0.6;
    plBox.classList.toggle('show', showP);
    plBox.inert = !open;
    if (open) open.planets.forEach((pl) => {
      const b = pl.btn; if (!b) return;
      b.style.transform = `translate(${(pl.sx + pl.sr + 10).toFixed(1)}px, ${pl.sy.toFixed(1)}px) translate(0, -50%)`;
      b.classList.toggle('hot', pl === hoverP || pl === focus);
    });
  }

  function frame(ctx, w, h, dt) {
    if (w !== W || h !== H) layout(w, h);
    time += dt;
    orbitRate += ((open || hoverP ? 0 : 1) - orbitRate) * Math.min(1, dt * 6);
    orbitT += dt * orbitRate;
    if (banging) { bang = Math.min(1, bang + dt / BANG_SECONDS); if (bang >= 1) banging = false; }
    const k = 1 - Math.pow(1 - bang, 4);
    moveCamera(w, h, dt);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const g of galaxies) drawGalaxy(ctx, w, h, g, k, g === open ? 1 - zoomT * 0.45 : 1 - zoomT * 0.9);
    ctx.globalCompositeOperation = 'source-over';
    drawSun(ctx, w, h, k, Math.pow(1 - zoomT, 3)); // steep fade: the camera passes close to the sun on the way
    for (const g of galaxies) drawPlanets(ctx, w, h, g, k, g === open ? 1 : 1 - zoomT, g === open && zoomT > 0.3);
    placeLabels();
  }

  const stage = createStage(canvas, { onFrame: frame });

  // ---- buttons that follow the scene -----------------------------------------------------------
  function renderGalaxyButtons() {
    gxBox.innerHTML = galaxies.map((g) =>
      `<button type="button" class="gx" data-field="${g.L.id}" data-galaxy="${g.L.id}">` +
      `<span class="gx-name">${g.L.name} <span class="gx-c" aria-hidden="true">${g.planets.length}</span></span>` +
      `<span class="gx-sub">${g.L.star} galaxy · ${g.planets.length} program${g.planets.length === 1 ? '' : 's'}</span></button>`).join('');
    galaxies.forEach((g) => { g.btn = gxBox.querySelector(`[data-galaxy="${g.L.id}"]`); });
  }
  function renderPlanetButtons(g) {
    plBox.dataset.field = g.L.id;
    plBox.innerHTML = g.planets.map((pl) => `<button type="button" class="pl" data-planet="${esc(pl.p.id)}">${esc(pl.p.name)}</button>`).join('');
    g.planets.forEach((pl) => { pl.btn = plBox.querySelector(`[data-planet="${CSS.escape(pl.p.id)}"]`); });
  }

  // ---- navigation between levels ---------------------------------------------------------------
  const setHash = (h) => history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  const findGalaxy = (id) => galaxies.find((g) => g.L.id === id);
  const findPlanet = (id) => { for (const g of galaxies) for (const pl of g.planets) if (pl.p.id === id) return [g, pl]; return []; };

  function openGalaxy(id, { silent = false } = {}) {
    const g = findGalaxy(id);
    if (!g) return false;
    if (open !== g) { closePlanet({ silent: true }); open = g; renderPlanetButtons(g); }
    level = 'galaxy';
    back.hidden = false;
    title.hidden = false;
    title.dataset.field = g.L.id;
    title.innerHTML = `<span class="lbl">${g.L.star} galaxy</span> <b>${g.L.name}</b> <span>${g.planets.length} program${g.planets.length === 1 ? '' : 's'} · choose a planet</span>`;
    if (scrollY > 40) scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    if (!silent) { setHash('galaxy-' + id); setTimeout(() => { if (open === g && !focus && !plBox.contains(document.activeElement)) plBox.querySelector('.pl')?.focus({ preventScroll: true }); }, reduced ? 0 : 900); }
    stage.invalidate();
    return true;
  }
  function openPlanet(id) {
    const [g, pl] = findPlanet(id);
    if (!pl) return false;
    openGalaxy(g.L.id, { silent: true });
    focus = pl;
    panelBody.innerHTML = projectBody(pl.p);
    panel.dataset.field = g.L.id;
    panel.hidden = false;
    panel.classList.remove('arrive'); void panel.offsetWidth; panel.classList.add('arrive');
    panel.focus({ preventScroll: true });
    setHash('planet-' + id);
    stage.invalidate();
    return true;
  }
  function closePlanet({ silent = false } = {}) {
    if (!focus) return;
    const id = focus.p.id;
    focus = null; panel.hidden = true;
    if (!silent && open) { setHash('galaxy-' + open.L.id); plBox.querySelector(`[data-planet="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }
    stage.invalidate();
  }
  function toUniverse() {
    const id = open?.L.id;
    closePlanet({ silent: true });
    open = null; level = 'universe';
    back.hidden = true; title.hidden = true;
    setHash('');
    if (id) gxBox.querySelector(`[data-galaxy="${id}"]`)?.focus({ preventScroll: true });
    stage.invalidate();
  }
  function step(dir) {
    if (!open || !focus) return;
    const list = open.planets, i = list.indexOf(focus);
    openPlanet(list[(i + dir + list.length) % list.length].p.id);
  }

  // ---- input ---------------------------------------------------------------------------------
  function hit(e) {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (open) {
      let best = null, bd = Infinity;
      for (const pl of open.planets) { const d = Math.hypot(x - pl.sx, y - pl.sy); if (pl.sr && d < pl.sr + 14 && d < bd) { best = pl; bd = d; } }
      return { planet: best };
    }
    let best = null, bd = Infinity;
    for (const g of galaxies) { const d = Math.hypot(x - g.sx, y - g.sy); if (d < g.gs * 0.9 && d < bd) { best = g; bd = d; } }
    return { galaxy: best };
  }
  const hero = canvas.closest('section');
  hero.addEventListener('pointermove', (e) => {
    const b = hero.getBoundingClientRect();
    ptr.tx = ((e.clientX - b.left) / b.width - 0.5) * 2;
    ptr.ty = ((e.clientY - b.top) / b.height - 0.5) * 2;
    if (e.target === canvas) {
      const h = hit(e);
      hoverG = h.galaxy || null; hoverP = h.planet || null;
      canvas.classList.toggle('hot', !!(hoverG || hoverP));
    }
    stage.invalidate();
  }, { passive: true });
  canvas.addEventListener('pointerleave', () => { hoverG = hoverP = null; canvas.classList.remove('hot'); stage.invalidate(); });
  canvas.addEventListener('click', (e) => {
    const h = hit(e);
    if (h.galaxy) openGalaxy(h.galaxy.L.id);
    else if (h.planet) openPlanet(h.planet.p.id);
  });
  gxBox.addEventListener('click', (e) => { const b = e.target.closest('[data-galaxy]'); if (b) openGalaxy(b.dataset.galaxy); });
  gxBox.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-galaxy]'); hoverG = b ? findGalaxy(b.dataset.galaxy) : null; stage.invalidate(); });
  gxBox.addEventListener('pointerout', () => { hoverG = null; stage.invalidate(); });
  gxBox.addEventListener('focusin', (e) => { const b = e.target.closest('[data-galaxy]'); hoverG = b ? findGalaxy(b.dataset.galaxy) : null; stage.invalidate(); });
  plBox.addEventListener('click', (e) => { const b = e.target.closest('[data-planet]'); if (b) openPlanet(b.dataset.planet); });
  plBox.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-planet]'); hoverP = b ? findPlanet(b.dataset.planet)[1] : null; stage.invalidate(); });
  plBox.addEventListener('pointerout', () => { hoverP = null; stage.invalidate(); });
  back.addEventListener('click', toUniverse);
  panel.querySelector('[data-close]').addEventListener('click', () => closePlanet());
  panel.querySelector('[data-prev]').addEventListener('click', () => step(-1));
  panel.querySelector('[data-next]').addEventListener('click', () => step(1));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (focus) closePlanet(); else if (open) toUniverse();
  });

  document.addEventListener('cosmos:data', () => {
    const gid = open?.L.id, pid = focus?.p.id;
    buildGalaxies();
    if (gid) { open = findGalaxy(gid); renderPlanetButtons(open); }
    if (pid) focus = findPlanet(pid)[1] || null;
    stage.invalidate();
  });

  buildGalaxies();
  return {
    openGalaxy, openPlanet, toUniverse,
    bang() { if (bang < 1 && !banging) { banging = true; stage.invalidate(); } },
    settle() { bang = 1; banging = false; stage.invalidate(); },
  };
}
