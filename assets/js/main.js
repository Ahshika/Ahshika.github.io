/* Entry point: wires the data, the universe, the constellations and the page effects together. */
import { store, loadProjects, loadStats, platformList, testsOf } from './data.js';
import { initUniverse } from './universe.js';
import { renderConstellations } from './constellations.js';
import { boot, sky, observeReveals, spotlight } from './fx.js';

const $ = (id) => document.getElementById(id);

// The intro starts first, before any waiting, so Skip / a key / a click work from the very first moment.
// It resolves with `seen` (true = skipped at once: reduced motion or already seen this session).
const introDone = new Promise((resolve) => boot($('boot'), { onBang: resolve }));

// The glyph atlases are drawn with JetBrains Mono: wait for it briefly, never block the page on it.
await Promise.race([document.fonts?.load('600 20px "JetBrains Mono"'), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});

sky($('sky'));
spotlight();
const markScrolled = () => document.body.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', markScrolled, { passive: true });
markScrolled();

const universe = initUniverse({
  canvas: $('universe'), copy: $('sun-copy'), gxBox: $('galaxy-labels'), plBox: $('planet-labels'),
  back: $('back'), title: $('galaxy-title'), panel: $('panel'),
});

// the universe explodes out of the intro's point of light (or simply appears when the intro was skipped at once)
introDone.then((seen) => {
  seen ? universe.settle() : universe.bang();
  document.body.classList.add('booted');
});

renderConstellations($('constellations'));

function updateFigures() {
  document.querySelectorAll('[data-count]').forEach((el) => (el.textContent = store.projects.length));
  const tests = store.stats?.totals?.total ?? store.projects.reduce((a, p) => a + testsOf(p), 0);
  document.querySelectorAll('[data-stat="tests"]').forEach((el) => (el.textContent = tests));
  document.querySelectorAll('[data-stat="platforms"]').forEach((el) => (el.textContent = platformList().length));
}

// Deep links: #galaxy-<id> opens a galaxy, #planet-<id> opens a program's file.
let deepLinked = false;
function followHash() {
  const m = /^#(galaxy|planet)-([a-z0-9-]+)$/.exec(location.hash);
  if (!m) return;
  m[1] === 'galaxy' ? universe.openGalaxy(m[2]) : universe.openPlanet(m[2]);
}
document.addEventListener('cosmos:data', () => {
  updateFigures();
  if (!deepLinked) { deepLinked = true; followHash(); }
});
// a hash typed or changed later (address bar, shared link while the page is open) is followed too
addEventListener('hashchange', followHash);

observeReveals();
try {
  await loadProjects();
} catch {
  $('galaxy-title').hidden = false;
  $('galaxy-title').textContent = 'Could not load the programs. Please reload the page.';
}
loadStats();
