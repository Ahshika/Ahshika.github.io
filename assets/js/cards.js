/* The planet file: the explanation card of one program, shown when its planet is chosen. */
import { esc, safeUrl, layerOf } from './util.js';
import { store } from './data.js';

const ARROW = '<span class="arr" aria-hidden="true">&#8599;</span>';

function linksHTML(p) {
  return [
    safeUrl(p.repo)
      ? `<a class="btn" href="${esc(p.repo)}" target="_blank" rel="noopener">Source ${ARROW}</a>`
      : '<span class="btn" aria-disabled="true">Private source</span>',
    safeUrl(p.live) ? `<a class="btn primary" href="${esc(p.live)}" target="_blank" rel="noopener">Launch app ${ARROW}</a>` : '',
    ...(p.downloads || []).filter((d) => safeUrl(d.url))
      .map((d) => `<a class="btn" href="${esc(d.url)}" rel="noopener"><span aria-hidden="true">&#8681;</span> ${esc(d.label)}</a>`),
    ...(p.extra || []).filter(([, u]) => safeUrl(u))
      .map(([l, u]) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ${ARROW}</a>`),
  ].join('');
}

/** Planet designation, e.g. "PL-03 · NEURA". */
const designation = (p) => `PL-${String(store.projects.indexOf(p) + 1).padStart(2, '0')} · ${layerOf(p.layer).star}`;

export function projectBody(p) {
  const L = layerOf(p.layer);
  const props = p.props.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  return `
    <div class="chead"><span class="lbl">${esc(designation(p))}</span><span class="ltag"><i class="dot"></i>${esc(L.name)} galaxy</span></div>
    <h3>${esc(p.name)}</h3>
    <p class="tagline">${esc(p.tagline)}</p>
    ${p.points.length ? `<ul class="points">${p.points.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <dl class="props">${props}<div><dt>Code mass</dt><dd>${esc(p.dim)}</dd></div></dl>
    <div class="stack">${p.stack.map((s) => `<span>${esc(s)}</span>`).join('')}</div>
    <div class="links">${linksHTML(p)}</div>`;
}
