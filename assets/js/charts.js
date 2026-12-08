/**
 * charts.js — one small, dependency-free line chart drawn as SVG.
 *
 * Used for buffer projections and cumulative shortfall. Kept deliberately simple:
 * one axis, at most two lines, each line named at its end, a shaded band for
 * the shock period, and a hover read-out. A table of the same numbers is
 * offered next to every chart by the page that calls this.
 */

const NS = 'http://www.w3.org/2000/svg';

function el(name, attrs = {}, text) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @param {HTMLElement} container
 * @param {Object} o
 * @param {Array<{name:string, color:string, values:number[], dashed?:boolean}>} o.series
 * @param {string} o.stepName     "day" or "week"
 * @param {string} o.yLabel       Axis title
 * @param {{from:number, to:number, label:string}} [o.band]  Shock period
 * @param {Array<{x:number, label:string}>} [o.markers]      Vertical markers
 * @param {string} o.summary      Text alternative for screen readers
 * @param {number} [o.width]      Drawing width in SVG units (default 720); smaller suits narrow panels
 * @param {number} [o.height]     Drawing height in SVG units (default 320)
 * @param {number} [o.rightMargin] Space for end labels (default 150)
 */
export function lineChart(container, o) {
  const W = o.width ?? 720, H = o.height ?? 320;
  const m = { top: 52, right: o.rightMargin ?? 150, bottom: 46, left: 52 };
  const n = o.series[0].values.length;
  const yMax = Math.max(1, ...o.series.flatMap((s) => s.values)) * 1.08;
  const x = (i) => m.left + (i / (n - 1)) * (W - m.left - m.right);
  const y = (v) => H - m.bottom - (v / yMax) * (H - m.top - m.bottom);

  container.replaceChildren();
  const wrap = document.createElement('div');
  wrap.className = 'chart';
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.summary });
  wrap.append(svg);

  // Shock period band
  if (o.band) {
    const x0 = x(Math.max(0, o.band.from)), x1 = x(Math.min(n - 1, o.band.to));
    svg.append(el('rect', { x: x0, y: m.top, width: Math.max(0, x1 - x0), height: H - m.top - m.bottom, class: 'chart-band' }));
    svg.append(el('text', { x: x0 + 6, y: H - m.bottom - 8, class: 'chart-note' }, o.band.label));
  }

  // Horizontal grid and y labels (4 ticks)
  const tickStep = niceStep(yMax / 4);
  for (let v = 0; v <= yMax; v += tickStep) {
    svg.append(el('line', { x1: m.left, x2: W - m.right, y1: y(v), y2: y(v), class: v === 0 ? 'chart-axis' : 'chart-grid' }));
    svg.append(el('text', { x: m.left - 8, y: y(v) + 4, class: 'chart-tick', 'text-anchor': 'end' }, trim(v)));
  }
  svg.append(el('text', { x: m.left - 40, y: 18, class: 'chart-title' }, o.yLabel));

  // x ticks
  const every = n > 28 ? 7 : n > 14 ? 4 : 2;
  for (let i = 0; i < n; i += every) {
    svg.append(el('text', { x: x(i), y: H - m.bottom + 18, class: 'chart-tick', 'text-anchor': 'middle' }, i));
  }
  svg.append(el('text', { x: (m.left + W - m.right) / 2, y: H - 8, class: 'chart-title', 'text-anchor': 'middle' },
    `${cap(o.stepName)}s since the warning`));

  // Markers
  for (const mk of o.markers ?? []) {
    if (mk.x < 0 || mk.x > n - 1) continue;
    svg.append(el('line', { x1: x(mk.x), x2: x(mk.x), y1: m.top, y2: H - m.bottom, class: 'chart-marker' }));
    svg.append(el('text', { x: x(mk.x), y: m.top - 8, class: 'chart-note', 'text-anchor': 'middle' }, mk.label));
  }

  // Lines, named at their ends
  const endYs = [];
  o.series.forEach((s) => {
    const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    svg.append(el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(s.dashed ? { 'stroke-dasharray': '6 5' } : {}) }));
    let ly = y(s.values[n - 1]) + 4;
    while (endYs.some((p) => Math.abs(p - ly) < 16)) ly -= 16; // keep end labels apart
    endYs.push(ly);
    svg.append(el('circle', { cx: x(n - 1), cy: y(s.values[n - 1]), r: 4, fill: s.color, stroke: '#fff', 'stroke-width': 2 }));
    svg.append(el('text', { x: x(n - 1) + 10, y: ly, class: 'chart-label' }, s.name));
  });

  // Hover read-out
  const cross = el('line', { y1: m.top, y2: H - m.bottom, class: 'chart-cross', visibility: 'hidden' });
  svg.append(cross);
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  wrap.append(tip);
  const hit = el('rect', { x: m.left, y: m.top, width: W - m.left - m.right, height: H - m.top - m.bottom, fill: 'transparent' });
  svg.append(hit);
  const show = (evt) => {
    const box = svg.getBoundingClientRect();
    const px = ((evt.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.left) / (W - m.left - m.right)) * (n - 1))));
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren();
    const head = document.createElement('strong');
    head.textContent = `${cap(o.stepName)} ${i}`;
    tip.append(head);
    o.series.forEach((s) => {
      const row = document.createElement('div');
      const key = document.createElement('span');
      key.className = 'chart-key';
      key.style.background = s.color;
      row.append(key, `${s.name}: ${trim(s.values[i])}`);
      tip.append(row);
    });
    tip.hidden = false;
    const left = (x(i) / W) * box.width;
    tip.style.left = `${Math.max(0, Math.min(box.width - 190, left + 12))}px`;
  };
  hit.addEventListener('pointermove', show);
  hit.addEventListener('pointerdown', show);
  hit.addEventListener('pointerleave', () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); });

  container.append(wrap);
}

function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
}
function trim(v) { return (Math.round(v * 10) / 10).toString(); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/**
 * A small trend line with no axes, for monitoring cards. The text next to it
 * carries the numbers; the line shows only the shape of the recent record.
 *
 * @param {number[]} values  Oldest first.
 * @param {string} label     Text alternative, e.g. "Trend over the past 24 months".
 */
export function sparkline(values, label) {
  const W = 160, H = 36, pad = 3;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'spark');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  if (!values || values.length < 2) return svg;
  const lo = Math.min(...values), hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (i) => pad + (i / (values.length - 1)) * (W - 2 * pad);
  const y = (v) => H - pad - ((v - lo) / span) * (H - 2 * pad);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  svg.append(el('path', { d, fill: 'none', stroke: '#0b4f4b', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  svg.append(el('circle', { cx: x(values.length - 1), cy: y(values[values.length - 1]), r: 3.5, fill: '#0b4f4b' }));
  return svg;
}
