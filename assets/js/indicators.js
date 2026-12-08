/**
 * indicators.js — the indicator list page.
 * Reads data/indicators.json and shows it as one table per group,
 * with buttons to filter by the capacity or role each indicator describes.
 */

import { h, loadJSON } from './util.js';

const root = document.getElementById('registry');
let active = 'all';

loadJSON('data/indicators.json').then(draw).catch(() => {
  root.replaceChildren(h('p', { class: 'notice' }, 'The list could not be loaded. The same information is in data/indicators.json.'));
});

function draw(reg) {
  const roles = Object.entries(reg.roles);
  const shown = reg.indicators.filter((i) => active === 'all' || i.role === active);

  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter indicators by role' },
    h('button', { 'aria-pressed': String(active === 'all'), onclick: () => { active = 'all'; draw(reg); } }, `All (${reg.indicators.length})`),
    ...roles.map(([id, r]) => h('button', {
      'aria-pressed': String(active === id),
      onclick: () => { active = id; draw(reg); },
    }, `${r.label} (${reg.indicators.filter((i) => i.role === id).length})`)));

  const explain = active === 'all'
    ? h('p', {}, 'Each indicator describes one of seven parts of vulnerability. Choose one to narrow the list.')
    : h('p', {}, h('strong', {}, `${reg.roles[active].label}. `), reg.roles[active].description);

  const groups = reg.domains
    .map((d) => ({ ...d, items: shown.filter((i) => i.domain === d.id) }))
    .filter((d) => d.items.length);

  const tables = groups.map((d) => h('section', {},
    h('h2', {}, d.name),
    h('div', { class: 'table-wrap' },
      h('table', { class: 'readings registry' },
        h('thead', {}, h('tr', {},
          h('th', { scope: 'col' }, 'Indicator'), h('th', { scope: 'col' }, 'Role'),
          h('th', { scope: 'col' }, 'Measured in'), h('th', { scope: 'col' }, 'Candidate source'),
          h('th', { scope: 'col' }, 'Update frequency'), h('th', { scope: 'col' }, 'Availability'))),
        h('tbody', {}, ...d.items.map((i) => h('tr', {},
          h('th', { scope: 'row' }, i.name, h('span', { class: 'meta' }, i.question)),
          h('td', {}, reg.roles[i.role].label),
          h('td', {}, i.unit),
          h('td', {}, i.source),
          h('td', {}, i.frequency),
          h('td', {}, i.monitored
            ? h('span', { class: 'tag monitored' }, reg.availabilityLabels.monitored)
            : h('span', { class: `tag avail-${i.availability}` }, reg.availabilityLabels[i.availability])))))))));

  const gaps = reg.indicators.filter((i) => i.availability === 'gap').length;
  root.replaceChildren(filters, explain, ...tables,
    h('p', { class: 'meta' }, `${reg.indicators.filter((i) => i.monitored).length} indicators are already monitored automatically from official sources. ${gaps} of the ${reg.indicators.length} are not measured today. Many of them describe buffers and anticipatory capacity, which is where better information would help most.`));
}
