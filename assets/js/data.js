/* Project data. Projects come ONLY from data/projects.json (kept in sync by the automation,
   software only); test counts come from stats.json (refreshed by a GitHub Action).
   Nothing here imports repositories on its own. */
import { LAYERS } from './util.js';

export const store = { projects: [], stats: null };

const PLATFORM_ORDER = ['Web', 'Windows', 'Android', 'iOS', 'Cloud'];
const repoKey = (p) => (p.repo || '').replace(/\/+$/, '').split('/').pop().toLowerCase();
const testsLabel = (t) => [t.unit ? `${t.unit} unit` : '', t.load ? `${t.load} load` : ''].filter(Boolean).join(' · ');

/** Writes each project's live test count into its "Tests" property and keeps the total on p.tests. */
function applyStats() {
  if (!store.stats) return;
  const byRepo = {};
  Object.entries(store.stats.repos || {}).forEach(([n, t]) => (byRepo[n.toLowerCase()] = t));
  store.projects.forEach((p) => {
    const t = byRepo[repoKey(p)];
    if (!t || !t.total) return;
    p.tests = t.total;
    const i = p.props.findIndex(([k]) => k === 'Tests');
    const j = i >= 0 ? i : p.props.findIndex(([k]) => k === 'Language');
    if (j >= 0) p.props[j] = ['Tests', testsLabel(t)];
  });
}

/** Number of tests a project has, from stats.json or, before it loads, from its "Tests" property. */
export function testsOf(p) {
  if (p.tests) return p.tests;
  const pr = p.props.find(([k]) => k === 'Tests');
  return pr ? String(pr[1]).match(/\d+/g)?.reduce((a, b) => a + Number(b), 0) || 0 : 0;
}

/** Platforms collected from every project's "Platform" property, in a fixed order. */
export function platformList() {
  const set = new Set();
  store.projects.forEach((p) => {
    const pr = p.props.find(([k]) => k === 'Platform');
    if (pr) String(pr[1]).split('·').forEach((x) => { x = x.trim(); if (x) set.add(x === 'Win' ? 'Windows' : x); });
  });
  const rank = (x) => { const i = PLATFORM_ORDER.indexOf(x); return i < 0 ? 99 : i; };
  return [...set].sort((a, b) => rank(a) - rank(b));
}

const emit = () => document.dispatchEvent(new CustomEvent('cosmos:data'));

export async function loadProjects() {
  const r = await fetch('data/projects.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`projects.json: HTTP ${r.status}`);
  const data = await r.json();
  // Defence in depth: this site shows software only; games live at ahshika.github.io/games/.
  store.projects = (Array.isArray(data.projects) ? data.projects : []).filter(
    (p) => p && p.family === 'SOFTWARE' && LAYERS.some((l) => l.id === p.layer)
  );
  applyStats();
  emit();
}

export async function loadStats() {
  try {
    const r = await fetch('stats.json', { cache: 'no-cache' });
    if (!r.ok) return;
    store.stats = await r.json();
  } catch {
    return; // stats are optional: the page keeps the values written in projects.json
  }
  applyStats();
  emit();
}
