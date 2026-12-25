/* Skills as constellations: every skill group is a star pattern whose stars are the tools
   actually shipped in the projects. Hovering a tool lights its star; hovering a chart draws its lines.
   Star positions come from a seeded random walk, so each constellation keeps its shape forever. */
import { esc, rng, hash } from './util.js';

const SKILLS = [
  { id: 'ai', name: 'AI & prompts', color: '#ffc65c', items: ['System prompts', 'JSON Schema output', 'Gemini', 'faster-whisper', 'NLLB-200', 'Piper TTS', 'Silero VAD', 'CUDA'] },
  { id: 'automation', name: 'Automation', color: '#ffe08a', items: ['WhatsApp / Telegram / Meta webhooks', 'Google Apps Script', 'GitHub Actions', 'Playwright', 'Grafana k6'] },
  { id: 'frontend', name: 'Frontend', color: '#5ce1ff', items: ['React 18/19', 'TypeScript', 'Tailwind CSS', 'Vite', 'WebGL2'] },
  { id: 'backend', name: 'Backend', color: '#8fb4ff', items: ['Node.js', 'Express', 'FastAPI', 'REST & WebSocket APIs', 'Embedded HTTP server (shelf)'] },
  { id: 'desktop', name: 'Desktop', color: '#7dffb0', items: ['Electron', 'C# · .NET 10 · WPF', 'Windows APIs (WASAPI loopback)', 'Tkinter', 'Inno Setup & NSIS installers'] },
  { id: 'mobile', name: 'Mobile', color: '#ff7ad9', items: ['Flutter & Riverpod', 'Capacitor (Android / iOS)', 'Native Java bridges', 'Signed release builds'] },
  { id: 'systems', name: 'Systems & hardware', color: '#b9a4ff', items: ['SIC / SIC-XE assembler & simulator', 'VHDL & Verilog', 'GHDL · Yosys · Icarus Verilog', 'Computer architecture design'] },
  { id: 'data', name: 'Data', color: '#c79bff', items: ['SQLite', 'IndexedDB', 'Firebase Firestore', 'localStorage'] },
  { id: 'security', name: 'Security', color: '#ff8a5c', items: ['AES-256', 'scrypt', 'TOTP 2FA', 'Ed25519 licence signing', 'Code obfuscation'] },
  { id: 'gis', name: 'GIS & CAD', color: '#e7ecf1', items: ['DWG / DXF parsing', 'Georeferencing & proj4', 'Leaflet', 'EXIF geotagging', 'NMEA GPS'] },
  { id: 'languages', name: 'Languages', color: '#9aa3c7', items: ['TypeScript', 'JavaScript', 'Python', 'Dart', 'C#', 'Java'] },
];

const W = 300, H = 180, PAD = 22;

/** Random walk with a minimum spacing, kept inside the chart. */
function starPoints(id, n) {
  const R = rng(hash(id));
  const pts = [[PAD + 20 + R() * 60, PAD + 20 + R() * (H - 2 * PAD - 40)]];
  let heading = R() * Math.PI * 2;
  while (pts.length < n) {
    const [x0, y0] = pts[pts.length - 1];
    let best = null;
    for (let tries = 0; tries < 24 && !best; tries++) {
      heading += (R() - 0.5) * 1.8;
      const step = 46 + R() * 30;
      const x = x0 + Math.cos(heading) * step, y = y0 + Math.sin(heading) * step * 0.8;
      const inside = x > PAD && x < W - PAD && y > PAD && y < H - PAD;
      if (inside && pts.every(([a, b]) => Math.hypot(a - x, b - y) > 38)) best = [x, y];
      else if (!inside) heading += Math.PI / 2;
    }
    pts.push(best || [PAD + R() * (W - 2 * PAD), PAD + R() * (H - 2 * PAD)]);
  }
  return pts;
}

export function renderConstellations(box) {
  box.innerHTML = SKILLS.map((c) => {
    const pts = starPoints(c.id, c.items.length);
    const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const stars = pts.map(([x, y], i) =>
      `<g class="st" data-i="${i}"><circle class="halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.2 + (i % 3) * 0.7).toFixed(1)}"/>` +
      `<text x="${(x + 8).toFixed(1)}" y="${(y - 7).toFixed(1)}">${String(i + 1).padStart(2, '0')}</text></g>`).join('');
    return `<article class="const reveal" data-c="${c.id}">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
        <path class="meridian" d="M0 ${H * 0.72} Q${W / 2} ${H * 0.42} ${W} ${H * 0.72}"/>
        <path class="meridian" d="M${W * 0.62} 0 Q${W * 0.5} ${H / 2} ${W * 0.62} ${H}"/>
        <path class="lines" pathLength="100" d="${d}"/>${stars}
      </svg>
      <h3><span class="lbl">Constellation</span>${esc(c.name)}</h3>
      <ol>${c.items.map((t, i) => `<li data-i="${i}" tabindex="0"><b>${String(i + 1).padStart(2, '0')}</b>${esc(t)}</li>`).join('')}</ol>
    </article>`;
  }).join('');

  box.querySelectorAll('.const').forEach((el) => {
    el.style.setProperty('--c', SKILLS.find((s) => s.id === el.dataset.c).color);
    const light = (i, on) => el.querySelector(`.st[data-i="${i}"]`)?.classList.toggle('lit', on);
    el.addEventListener('mouseover', (e) => { const li = e.target.closest('li'); if (li) light(li.dataset.i, true); });
    el.addEventListener('mouseout', (e) => { const li = e.target.closest('li'); if (li) light(li.dataset.i, false); });
    el.addEventListener('focusin', (e) => { const li = e.target.closest('li'); if (li) light(li.dataset.i, true); });
    el.addEventListener('focusout', (e) => { const li = e.target.closest('li'); if (li) light(li.dataset.i, false); });
  });
}
