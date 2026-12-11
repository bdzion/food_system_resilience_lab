/**
 * app.js — the self-assembling stress-test dashboard.
 *
 * The page works like a speaker and a slide:
 *   - the narration column asks the questions and explains one idea at a time;
 *   - the dashboard board starts empty and gains one panel, or one element of
 *     a panel, each time the reader presses Continue.
 *
 * The board opens on the conceptual framework (data/framework.json): five
 * stages from understanding vulnerability to transformation. Four questions
 * set the scenario. Eight steps then build seven panels, stage by stage, and
 * the framework shrinks to a strip that shows where the reader is.
 *
 * Content lives in data/*.json. Arithmetic lives in model.js. Live feeds are
 * fetched by monitor.js. This file decides what to show, and when.
 */

import { simulate, cost, sweepDecisionStep, ledger, expectedCosts, cascadeTiming } from './model.js';
import { lineChart, sparkline } from './charts.js';
import { loadMonitoring } from './monitor.js';
import { frameworkFull, frameworkStrip, stepsOf } from './framework.js';
import { h, loadJSON, money, plural } from './util.js';

const COLOUR = { plan: '#0A8F86', none: '#B8562A' };

/**
 * The eight steps of the build, grouped into the five stages of the
 * conceptual framework. Read from data/framework.json at start-up:
 * [{ id, nav, stage }], in order.
 */
let STEPS = [];

/**
 * The seven dashboard panels. `from` is the [step, beat] at which a panel
 * first appears; `steps` are the steps that add to it; `full` names the
 * component of a full assessment system that the panel stands for.
 */
const PANELS = [
  { id: 'map', title: 'System map', from: [0, 0], steps: [0],
    full: 'mapped supply chains with volumes, locations and the organisations involved.' },
  { id: 'ind', title: 'Vulnerability indicators', from: [1, 0], steps: [1, 2],
    full: 'a reviewed indicator registry, with data agreements for every indicator.' },
  { id: 'buf', title: 'Accessible buffer', from: [2, 3], steps: [2],
    full: 'measured buffers for each commodity and region: how much exists, and how much can be reached in time.' },
  { id: 'mon', title: 'Live monitoring', from: [3, 0], steps: [3],
    full: 'automated feeds for every measurable indicator, with alerts when a reading leaves its usual range.' },
  { id: 'out', title: 'Buffer outlook', from: [4, 0], steps: [4],
    full: 'tested projection models for each buffer, with uncertainty ranges.' },
  { id: 'cas', title: 'Cascading impacts', from: [5, 0], steps: [5],
    full: 'evidence-based models of how failures spread between links, regions and commodities.' },
  { id: 'test', title: 'Stress test', from: [6, 0], steps: [6],
    full: 'agreed scenarios, sourced costs and exercises with the people who would decide.' },
  { id: 'res', title: 'Building resilience', from: [7, 0], steps: [7],
    full: 'costed investment options compared across many scenarios, including compound shocks.' },
  { id: 'sum', title: 'Summary for decision-makers', from: [7, 1], steps: [7],
    full: 'a briefing drawn from sourced data and reviewed before it is shared.' },
];

const ROLE_ORDER = ['pressure', 'exposure', 'absorb', 'adapt', 'ready', 'change', 'outcome'];
const STATUS_WORD = { holding: 'Stable', thinning: 'Watch', low: 'Elevated risk', unknown: 'No data' };
const EVIDENCE = { documented: 'Documented in past events', plausible: 'Plausible, limited evidence', judgement: 'Analytical judgement' };

const state = {
  phase: 'intro', // intro | questions | ready | build
  q: 0,
  interest: null,
  story: null,
  severity: null,
  duration: null,
  step: 0,
  furthest: 0,
  furthestBeat: 0,
  fresh: null,
  full: false,
  response: null,
  decision: null,
  lossScale: 1,
  chance: 0.6,
};

let DATA, REG, FW;
let MON = null; // live monitoring, once loaded
const root = document.getElementById('app');

init();

async function init() {
  try {
    [DATA, REG, FW] = await Promise.all([loadJSON('data/storylines.json'), loadJSON('data/indicators.json'), loadJSON('data/framework.json')]);
    STEPS = stepsOf(FW).map((s) => ({ id: s.id, nav: s.name, stage: s.stage }));
  } catch (err) {
    root.replaceChildren(h('p', { class: 'notice' },
      'The stress test could not load its data files. If you opened this page straight from a folder, start a small local web server instead (see the README).'));
    return;
  }
  render();
  loadMonitoring().then((m) => {
    MON = m;
    fillPanels({ keepControls: true });
  });
}

/* ------------------------------------------------------------------ */
/* Scenario helpers                                                    */
/* ------------------------------------------------------------------ */

const story = () => state.story;
const sev = () => story().severity.find((s) => s.id === state.severity);
const dur = () => story().durations.find((d) => d.steps === state.duration);
const resp = () => story().responses.find((r) => r.id === state.response);
const econ = () => ({ ...story().economics, lossMultiplier: story().economics.lossMultiplier * state.lossScale });
const stepWord = (n) => plural(n, story().step);
const onStep = (t) => `${story().step} ${t}`;
const prep = () => (story().step === 'day' ? 'on' : 'in');
const at = (t) => `${prep()} ${onStep(t)}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function scenario(withResponse) {
  const st = story();
  return {
    need: 100,
    horizon: st.horizon,
    shockStart: st.warningLead,
    duration: state.duration,
    lossPct: sev().lossPct,
    reserve: st.reserve.accessibleSteps * 100,
    response: withResponse ? resp() : null,
    decisionStep: withResponse ? state.decision : null,
  };
}

function chooseStory(id) {
  const st = DATA.storylines.find((s) => s.id === id);
  Object.assign(state, { story: st, severity: null, duration: null, response: st.defaults.response, lossScale: 1, chance: 0.6 });
}

function setDecisionDefault() {
  const st = story();
  state.decision = Math.min(st.warningLead + Math.round(state.duration / 3), st.warningLead + state.duration);
}

/** Feeds that monitor this scenario, and the registry indicators they cover. */
function scenarioFeeds() {
  if (!MON) return { feeds: [], covered: new Set() };
  const feeds = MON.config.scenarios[story().id] ?? [];
  return { feeds, covered: new Set(feeds.map((f) => MON.config.feeds[f].indicator)) };
}

/** Has the build reached [s, b]? Everything is reached in the full view. */
function reached(s, b) {
  if (state.full) return true;
  if (state.phase !== 'build') return false;
  return s < state.furthest || (s === state.furthest && b <= state.furthestBeat);
}

/** Highlight an element if it was revealed by the last click. */
function mark(el, s, b) {
  if (state.fresh && state.fresh[0] === s && state.fresh[1] === b) {
    el.classList.add('fresh');
    el.setAttribute('data-fresh', '');
  }
  return el;
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */

function render({ focus = true } = {}) {
  const studio = h('div', { class: `studio${state.full ? ' is-full' : ''}` },
    state.full ? fullBar() : narrator(),
    board());
  root.replaceChildren(studio);
  fillPanels();
  if (focus) {
    const target = root.querySelector('[data-focus]');
    if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
  }
}

/** Position of an element on the page, ignoring any entrance animation. */
function pageTop(el) {
  let y = 0;
  for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
  return y;
}

/**
 * Bring what the last click added into view. If several panels changed, the
 * last one on the board is the current step's own panel, so that one wins.
 * Everything new in that panel is fitted between the sticky sentence and any
 * fixed control bar; if it is too tall, its top is shown.
 */
function scrollToFresh() {
  const fresh = [...root.querySelectorAll('.board [data-fresh]')];
  if (!fresh.length) return;
  const panel = fresh[fresh.length - 1].closest('.panel');
  const mine = panel ? fresh.filter((el) => el === panel || panel.contains(el)) : fresh;
  const top = Math.min(...mine.map(pageTop));
  const bottom = Math.max(...mine.map((el) => pageTop(el) + el.offsetHeight));
  const bar = root.querySelector('.narrator .controls');
  const barH = bar && getComputedStyle(bar).position === 'fixed' ? bar.offsetHeight : 0;
  const head = root.querySelector('.board-head');
  const headH = head && getComputedStyle(head).position === 'sticky' ? head.offsetHeight : 0;
  const topSafe = headH + 14;
  const room = window.innerHeight - barH - 14 - topSafe;
  const viewTop = window.scrollY + topSafe;
  if (top >= viewTop && bottom <= viewTop + room) return;
  const target = bottom - top >= room ? top - topSafe : top - topSafe - (room - (bottom - top)) / 2;
  window.scrollTo({ top: Math.max(0, target), behavior: prefersCalm() ? 'auto' : 'smooth' });
}

/* ---------- the scenario sentence ---------- */

function sentence() {
  const blank = (text, filled) => h('span', { class: filled ? 'slot filled' : 'slot' }, filled ? text : ' ');
  const interest = DATA.interests.find((i) => i.id === state.interest);
  const st = state.story;
  const parts = [
    'I want to explore ', blank(interest && lower(interest.label), !!interest), '. ',
    'What happens to ', blank(st?.foodInSentence, !!st), ' in ', blank(st?.place, !!st),
    ' if ', blank(st?.shockLead, !!st), ' ', blank(state.severity && sev().description, !!state.severity),
    ' for ', blank(state.duration && dur().label, !!state.duration),
  ];
  if (reached(6, 0)) {
    parts.push(', and we decide to ', blank(lower(resp().label), true), ` ${prep()} `, blank(onStep(state.decision), true));
  }
  parts.push('?');
  return h('p', { class: 'sentence', id: 'sentence' }, ...parts);
}

function refreshSentence() {
  document.getElementById('sentence')?.replaceWith(sentence());
}

/* ---------- the board ---------- */

function board() {
  const building = state.phase === 'build' || state.full;
  const visible = building ? PANELS.filter((p) => reached(...p.from)) : [];
  // Before the build: the whole framework, so the reader sees the path first.
  // During and after it: a compact strip that says which stage they are in.
  return h('section', { class: 'board', 'aria-label': 'Your dashboard' },
    building ? h('div', { class: 'print-head' },
      h('p', {}, h('strong', {}, 'Food System Resilience Lab: stress-test dashboard'), `, printed ${new Date().toLocaleDateString('en-CA', { dateStyle: 'long' })}`),
      h('p', {}, 'Prototype for discussion. Values are illustrative, except Live monitoring, which shows observed official data.')) : null,
    // On the opening screen the sentence is still empty, so the framework stands alone.
    state.phase === 'intro' ? null : h('div', { class: 'board-head' }, sentence()),
    building
      ? frameworkStrip(FW, state.step, state.furthest, state.full, (i) => goStep(i))
      : frameworkFull(FW, { startHere: state.phase === 'ready', animate: state.phase === 'intro' }),
    building ? h('div', { class: 'board-grid' }, ...visible.map(shell)) : null);
}

function shell(p) {
  const current = !state.full && p.steps.includes(state.step);
  const el = h('article', {
    class: `panel panel-${p.id}${state.full ? '' : current ? ' is-current' : ' is-past'}`,
    id: `panel-${p.id}`, 'aria-labelledby': `ph-${p.id}`,
  },
  h('header', { class: 'panel-head' },
    h('h2', { id: `ph-${p.id}` }, p.title),
    !state.full && !current ? h('button', { class: 'linkish', onclick: () => goStep(p.from[0]) }, 'Revisit this step') : null),
  h('div', { class: 'panel-body' }),
  h('p', { class: 'panel-foot' }, h('strong', {}, 'In a full system: '), p.full));
  return mark(el, ...p.from);
}

const FILL = { map: fillMap, ind: fillInd, buf: fillBuf, mon: fillMon, out: fillOut, cas: fillCas, test: fillTest, res: fillRes, sum: fillSum };

function fillPanels({ keepControls = false } = {}) {
  for (const p of PANELS) {
    const body = root.querySelector(`#panel-${p.id} .panel-body`);
    if (!body) continue;
    if (p.id === 'test' && keepControls) fillTestResults(body.querySelector('.test-results'));
    else FILL[p.id](body);
  }
}

/** Called when a stress-test control changes; keeps the controls in place. */
function scenarioChanged() {
  refreshSentence();
  fillPanels({ keepControls: true });
}

/* ---------- navigation ---------- */

function advance() {
  const beats = NARRATION[STEPS[state.step].id]().length;
  if (state.step < state.furthest) { goStep(state.step + 1); return; }
  if (state.furthestBeat < beats - 1) {
    state.furthestBeat += 1;
    state.fresh = [state.step, state.furthestBeat];
  } else if (state.step < STEPS.length - 1) {
    state.step += 1;
    state.furthest = state.step;
    state.furthestBeat = 0;
    state.fresh = [state.step, 0];
  } else {
    state.full = true;
    state.fresh = null;
    render();
    window.scrollTo({ top: 0 });
    return;
  }
  render({ focus: false });
  const latest = root.querySelector('.narration .fresh') ?? root.querySelector('.narration h2');
  latest?.focus({ preventScroll: true });
  requestAnimationFrame(scrollToFresh);
}

function showFull() {
  state.full = true;
  state.fresh = null;
  render();
  window.scrollTo({ top: 0 });
}

function goStep(i) {
  state.full = false;
  state.step = i;
  state.fresh = null;
  render();
  const p = PANELS.find((x) => x.from[0] === i) ?? PANELS.find((x) => x.steps.includes(i));
  const el = p && document.getElementById(`panel-${p.id}`);
  const head = root.querySelector('.board-head');
  const headH = head && getComputedStyle(head).position === 'sticky' ? head.offsetHeight : 0;
  if (el) requestAnimationFrame(() => window.scrollTo({ top: Math.max(0, pageTop(el) - headH - 14), behavior: prefersCalm() ? 'auto' : 'smooth' }));
}

function restart() {
  Object.assign(state, {
    phase: 'questions', q: 0, interest: null, story: null, severity: null, duration: null,
    step: 0, furthest: 0, furthestBeat: 0, fresh: null, full: false,
  });
  render();
  window.scrollTo({ top: 0 });
}

/* ------------------------------------------------------------------ */
/* Narration column                                                    */
/* ------------------------------------------------------------------ */

function narrator() {
  if (state.phase === 'intro') return introNarration();
  if (state.phase === 'questions') return questionNarration();
  if (state.phase === 'ready') return readyNarration();
  return buildNarration();
}

function introNarration() {
  return h('aside', { class: 'narrator' },
    h('h1', { 'data-focus': '' }, 'Shocks to the food system are inevitable. Crises are not.'),
    h('p', { class: 'lede' }, 'What separates the two is the buffers in place, and how early we act.'),
    h('p', {}, 'This site builds a food-system stress test with you. The board shows the path it follows: five stages, from understanding where the food system is vulnerable to deciding what to do about it.'),
    h('p', {}, 'Four short questions set the scenario. You then build each stage yourself, one panel at a time, until the dashboard is complete.'),
    h('div', { class: 'controls' },
      h('button', { class: 'btn primary', onclick: () => { state.phase = 'questions'; render(); } }, 'Start')),
    h('ul', { class: 'facts' },
      h('li', {}, 'About five minutes'),
      h('li', {}, 'No modelling background needed'),
      h('li', {}, 'Live monitoring uses real official data. All other values are illustrative.')));
}

function questionNarration() {
  const back = () => {
    if (state.q === 0) { state.phase = 'intro'; state.interest = null; }
    else {
      state.q -= 1;
      if (state.q === 0) state.story = null;
      if (state.q === 1) state.severity = null;
      if (state.q === 2) state.duration = null;
    }
    render();
  };
  const option = (label, hint, onclick) => h('button', { class: 'option', onclick }, h('strong', {}, label), h('span', {}, hint));
  let title, options;
  if (state.q === 0) {
    title = 'What would you like to explore?';
    options = DATA.interests.map((i) => option(i.label, i.hint, () => { state.interest = i.id; state.q = 1; render(); }));
  } else if (state.q === 1) {
    const interest = DATA.interests.find((i) => i.id === state.interest);
    title = 'Which shock do you want to test?';
    options = [
      ...interest.storylines.map((id) => DATA.storylines.find((s) => s.id === id)).map((s) =>
        option(s.option, s.optionHint, () => { chooseStory(s.id); state.q = 2; render(); })),
      ...interest.planned.map((label) => h('div', { class: 'option planned' }, h('strong', {}, label), h('span', {}, 'Planned for a later version'))),
    ];
  } else if (state.q === 2) {
    title = 'How severe is the shock?';
    options = story().severity.map((x) => option(x.label, cap(x.description), () => { state.severity = x.id; state.q = 3; render(); }));
  } else {
    title = 'How long does it last?';
    options = story().durations.map((x) => option(x.label, `Supply returns to normal after ${x.label}`, () => {
      state.duration = x.steps; setDecisionDefault(); state.phase = 'ready'; render();
    }));
  }
  return h('aside', { class: 'narrator' },
    h('p', { class: 'count' }, `Question ${state.q + 1} of 4`),
    h('h1', { 'data-focus': '' }, title),
    h('div', { class: 'options' }, ...options),
    h('div', { class: 'controls' }, h('button', { class: 'btn quiet', onclick: back }, 'Back')));
}

function readyNarration() {
  return h('aside', { class: 'narrator' },
    h('h1', { 'data-focus': '' }, 'Your scenario is set'),
    h('p', { class: 'lede' }, 'The question at the top of the board is the one we will test.'),
    h('p', {}, 'We begin with stage 1: understanding where the system is vulnerable. Each click adds one panel, or one piece of a panel, so you can follow the reasoning as the picture grows.'),
    h('p', { class: 'meta' }, 'The framework shrinks to a strip at the top of the board, so you can always see which stage you are in.'),
    h('div', { class: 'controls' },
      h('button', { class: 'btn quiet', onclick: () => { state.phase = 'questions'; state.q = 3; state.duration = null; render(); } }, 'Back'),
      h('button', { class: 'btn primary', onclick: () => {
        Object.assign(state, { phase: 'build', step: 0, furthest: 0, furthestBeat: 0, fresh: [0, 0] });
        render({ focus: false });
        root.querySelector('.narration h2')?.focus({ preventScroll: true });
        requestAnimationFrame(scrollToFresh);
      } }, 'Build the dashboard')));
}

function buildNarration() {
  const def = STEPS[state.step];
  const beats = NARRATION[def.id]();
  const shown = state.step < state.furthest ? beats.length : state.furthestBeat + 1;
  const lastBeat = shown >= beats.length;
  const lastStep = state.step === STEPS.length - 1;

  const progress = h('ol', { class: 'progress', 'aria-label': 'Steps' }, ...STEPS.map((s, i) => {
    const cls = i === state.step ? 'current' : i <= state.furthest ? 'done' : 'todo';
    const newStage = i > 0 && s.stage !== STEPS[i - 1].stage ? ' stage-start' : '';
    return h('li', { class: cls + newStage, title: s.nav },
      i <= state.furthest && i !== state.step
        ? h('button', { onclick: () => goStep(i), 'aria-label': `Step ${i + 1}: ${s.nav}` }, String(i + 1))
        : h('span', { ...(i === state.step ? { 'aria-current': 'step' } : {}), 'aria-label': `Step ${i + 1}: ${s.nav}` }, String(i + 1)));
  }));

  const nextLabel = !lastBeat ? 'Continue'
    : !lastStep ? `Next: ${STEPS[state.step + 1].nav}`
    : 'View the full dashboard';

  return h('aside', { class: 'narrator' },
    h('div', { class: 'progress-row' }, progress),
    h('div', { class: 'narrator-links' },
      h('button', { class: 'linkish small', onclick: showFull }, 'Skip to the full dashboard'),
      h('button', { class: 'linkish small', onclick: restart }, 'Start again')),
    h('p', { class: 'stage-line' }, `Stage ${def.stage + 1} of ${FW.stages.length}: ${FW.stages[def.stage].name}`),
    h('p', { class: 'count' }, `Step ${state.step + 1} of ${STEPS.length}: ${def.nav}`),
    h('div', { class: 'narration' }, ...beats.slice(0, shown).map((b, i) => {
      const el = h('div', { class: 'beat' }, ...b);
      if (state.fresh && state.fresh[0] === state.step && state.fresh[1] === i && i > 0) {
        el.classList.add('fresh'); el.setAttribute('tabindex', '-1');
      }
      el.querySelector('h2')?.setAttribute('tabindex', '-1');
      return el;
    })),
    h('div', { class: 'controls' },
      // On narrow screens the latest explanation travels with the Continue button,
      // so the reader sees the words and the new panel together. Screen readers
      // already have the full narration above, so the copy is hidden from them.
      h('div', { class: 'caption', 'aria-hidden': 'true' }, ...NARRATION[def.id]()[shown - 1].filter((n) => n.tagName !== 'H2')),
      state.step > 0 ? h('button', { class: 'btn quiet', onclick: () => goStep(state.step - 1) }, 'Back') : null,
      h('button', { class: 'btn primary', onclick: advance }, nextLabel),
      !lastBeat ? h('span', { class: 'more' }, `${beats.length - shown} more on this step`) : null));
}

function fullBar() {
  return h('div', { class: 'fullbar' },
    h('div', {},
      h('h1', { 'data-focus': '' }, 'Your stress-test dashboard'),
      h('p', {}, 'Every panel for this scenario, in the order of the framework. Each stands for one component of a full assessment system, named at its foot. The controls in the Buffer outlook and Stress test panels still work.')),
    h('div', { class: 'fullbar-actions' },
      h('button', { class: 'btn quiet', onclick: () => goStep(0) }, 'Replay the steps'),
      h('button', { class: 'btn quiet', onclick: () => window.print() }, 'Print'),
      h('a', { class: 'btn quiet', href: 'blueprint.html' }, 'View the blueprint'),
      h('button', { class: 'btn primary', onclick: restart }, 'Test another scenario')));
}

/* ---------- what the narration says at each step ---------- */
/* Each step returns a list of beats; each beat is a list of elements. */

const NARRATION = {
  map() {
    const st = story();
    const entry = st.chain.find((c) => c.entry);
    return [
      [h('h2', {}, `How does ${st.foodInSentence} reach people?`),
        h('p', {}, 'Start with the supply chain. Food moves through a chain of links, from farm inputs to households. The first panel maps that chain.')],
      [h('p', {}, 'The shock enters the chain at ', h('strong', {}, entry.label.toLowerCase()), '.'),
        h('p', {}, 'Where much of the flow depends on one route, supplier or facility, that link is a chokepoint: there is little backup if it fails.')],
      [h('p', {}, 'Every later panel measures the system against one protected function: what must keep working for people.'),
        h('p', { class: 'meta' }, 'A full assessment would track several functions, for different groups of people and places.')],
    ];
  },
  ind() {
    const n = story().indicators.length;
    return [
      [h('h2', {}, 'Where is this chain vulnerable?'),
        h('p', {}, 'Vulnerability depends on how exposed the chain is to a shock, how sensitive it is, and the capacities it can draw on.'),
        h('p', {}, `The second panel lists ${n} indicators for this scenario: measures that can be observed and updated. Each is labelled by what it measures.`)],
      [h('p', {}, 'Each indicator answers one question. Together they form the vulnerability assessment: a structured list of what to watch, and why.'),
        h('p', { class: 'meta' }, h('a', { href: 'indicators.html' }, `The full registry has ${REG.indicators.length} indicators`), '.')],
    ];
  },
  data() {
    const unknown = story().indicators.filter((i) => i.status === 'unknown').length;
    const r = story().reserve;
    return [
      [h('h2', {}, 'What data can evaluate these indicators?'),
        h('p', {}, 'Each indicator needs a source. The panel now shows a candidate source for each, and whether its data are published regularly, partly available, or not collected at all.')],
      [h('p', {}, 'With data in hand, each indicator gets a reading and a status: stable, watch, or elevated risk.'),
        h('p', { class: 'meta' }, 'These readings are illustrative. The next step connects real data.')],
      [h('p', {}, h('strong', {}, 'No data is not the same as no risk. '),
        `${unknown} of these indicators ${unknown === 1 ? 'has' : 'have'} no reading. A sound assessment reports such gaps rather than hiding them.`)],
      [h('p', {}, 'A buffer is anything that buys time when supply is cut: stocks, spare storage, savings, backup power.'),
        h('p', {}, `What counts is the accessible buffer: the share that can reach the people who need it, in time. Here it is ${r.accessibleSteps} of the ${r.nominalSteps} ${r.unit} reported. A new panel shows the gap.`)],
    ];
  },
  monitor() {
    return [
      [h('h2', {}, 'What do live readings show?'),
        h('p', {}, 'Some indicators can already be monitored automatically. The new panel connects to official sources, including Statistics Canada, the Bank of Canada, the World Bank and Environment and Climate Change Canada.'),
        h('p', {}, 'These are real, observed values. Each is compared with the same period in past years.')],
      [h('p', {}, 'How much of this scenario can be watched live? The panel now shows the coverage, and the indicators panel marks the rows the feeds cover.'),
        h('p', {}, 'The rest depend on data that no one collects regularly. Closing those gaps is the first job of a full system.')],
    ];
  },
  outlook() {
    const st = story();
    return [
      [h('h2', {}, 'If the shock arrives, how long will the buffer last?'),
        h('p', {}, `The clock starts at the first warning. ${st.warningText}`),
        h('p', {}, `Here the shock begins ${at(st.warningLead)} and lasts ${dur().label}. The new panel projects the accessible buffer with no additional action.`)],
      [h('p', {}, h('strong', {}, 'Try it. '), 'Change the severity or the duration in the panel, and watch how fast the buffer runs out. The question at the top, the cascade and the stress test follow your choice.'),
        h('p', { class: 'meta' }, 'A full system would give a range for each projection, and test past projections against what actually happened.')],
    ];
  },
  cascade() {
    return [
      [h('h2', {}, 'How do the impacts cascade?'),
        h('p', {}, 'Shocks rarely stay where they start. When one link fails, it puts pressure on the next.'),
        h('p', {}, 'The new panel shows the likely sequence, and when each stage begins, if no one acts.')],
      [h('p', {}, 'How sure are we? Each stage now carries a confidence label: documented in past events, plausible with limited evidence, or analytical judgement.'),
        h('p', { class: 'meta' }, 'In a full system, every link would cite the records or studies behind it.')],
    ];
  },
  test() {
    return [
      [h('h2', {}, 'Now run the stress test'),
        h('p', {}, 'Choose a response and a decision date in the new panel. The same shock runs twice: with no additional action, and with your response.'),
        h('p', {}, 'The board updates as you change the settings.')],
      [h('p', {}, 'Each response has a decision window: the period in which it can still be approved and delivered in time to help.'),
        h('p', {}, 'The panel now shows when the window closes, and the total cost of each path.')],
      [h('p', {}, h('strong', {}, 'Who pays, and who benefits? '),
        'Anticipatory action moves costs between groups. The group that pays to prepare is often not the group that avoids the loss.')],
      [h('p', {}, h('strong', {}, 'Test the uncertainty. '),
        'Warnings can be wrong, and the loss from a shortfall is hard to price. Change the two assumptions in the panel and see whether the answer holds.'),
        h('p', {}, 'Sometimes waiting is the better choice. A sound stress test can say so.')],
    ];
  },
  res() {
    return [
      [h('h2', {}, 'How could the system become more resilient?'),
        h('p', {}, 'Anticipatory action limits the damage from one shock. Transformative change reduces the vulnerability itself.'),
        h('p', {}, 'Each option in the last panel has a cost, often paid every year but needed only in a bad one.')],
      [h('p', {}, h('strong', {}, 'The dashboard is complete. '), 'A last panel sums up the scenario on one page, ready to print or share.'),
        h('p', {}, 'Each panel stands for one component of a full assessment system, named at its foot. ',
          h('a', { href: 'blueprint.html' }, 'The blueprint'), ' describes what each would become.')],
    ];
  },
};

/* ------------------------------------------------------------------ */
/* Panels                                                              */
/* ------------------------------------------------------------------ */

function fillMap(body) {
  const st = story();
  const showEntry = reached(0, 1);
  put(body, 
    h('ol', { class: 'chain' }, ...st.chain.map((c) => {
      const isEntry = showEntry && c.entry;
      return h('li', { class: isEntry ? 'entry' : '' },
        h('strong', {}, c.label), h('span', {}, c.detail),
        isEntry ? mark(h('em', {}, 'Shock enters here'), 0, 1) : null);
    })),
    reached(0, 2) ? mark(h('p', { class: 'protect' }, h('strong', {}, 'Protected function: '), `${st.protectedNeed}.`), 0, 2) : null);
}

function fillInd(body) {
  const st = story();
  const rows = st.indicators
    .map((i) => ({ ...REG.indicators.find((r) => r.id === i.id), ...i }))
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const showQuestion = reached(1, 1) && !reached(2, 0);
  const showData = reached(2, 0);
  const showReadings = reached(2, 1);
  const flagGaps = reached(2, 2);
  const live = reached(3, 1) ? scenarioFeeds().covered : new Set();

  const head = [h('th', { scope: 'col' }, 'Indicator')];
  if (showQuestion) head.push(mark(h('th', { scope: 'col' }, 'Question it answers'), 1, 1));
  if (showData) head.push(mark(h('th', { scope: 'col', class: 'source-cell' }, 'Candidate source'), 2, 0), mark(h('th', { scope: 'col' }, 'Data'), 2, 0));
  if (showReadings) head.push(mark(h('th', { scope: 'col' }, 'Reading'), 2, 1), mark(h('th', { scope: 'col' }, 'Status'), 2, 1));

  const tbody = rows.map((i) => {
    const isLive = live.has(i.id);
    const cells = [h('th', { scope: 'row' }, i.name, h('span', { class: 'meta' }, REG.roles[i.role].label))];
    if (showQuestion) cells.push(mark(h('td', {}, i.question), 1, 1));
    if (showData) {
      cells.push(mark(h('td', { class: 'source-cell' }, i.source), 2, 0));
      cells.push(isLive
        ? mark(h('td', {}, h('span', { class: 'tag monitored' }, 'Monitored automatically')), 3, 1)
        : mark(h('td', {}, h('span', { class: `tag avail-${i.availability}` }, REG.availabilityLabels[i.availability])), 2, 0));
    }
    if (showReadings) {
      if (isLive) {
        cells.push(mark(h('td', { colspan: 2 }, 'Observed value in the Live monitoring panel'), 3, 1));
      } else {
        cells.push(mark(h('td', {}, i.value), 2, 1),
          mark(h('td', {}, h('span', { class: `status ${i.status}` }, STATUS_WORD[i.status])), 2, 1));
      }
    }
    const gap = flagGaps && i.status === 'unknown' && !isLive;
    const tr = h('tr', { class: gap ? 'gap-row' : isLive ? 'live-row' : '' }, ...cells);
    return gap ? mark(tr, 2, 2) : tr;
  });

  put(body, 
    h('div', { class: 'table-wrap' },
      h('table', { class: 'readings compact' },
        h('thead', {}, h('tr', {}, ...head)),
        h('tbody', {}, ...tbody))),
    showReadings ? h('p', { class: 'meta' }, h('span', { class: 'tag example' }, 'Illustrative values'), ' Readings and status are examples, except where marked as monitored.') : null,
    h('p', { class: 'meta' }, h('a', { href: 'indicators.html' }, `Full registry: ${REG.indicators.length} indicators`)));
}

function fillBuf(body) {
  const r = story().reserve;
  const pct = (r.accessibleSteps / r.nominalSteps) * 100;
  put(body,
    h('h3', {}, r.name),
    h('div', { class: 'buffer-bar', role: 'img', 'aria-label': `Reported ${r.nominalSteps} ${r.unit}; accessible ${r.accessibleSteps}.` },
      h('div', { class: 'usable', style: `width:${pct}%` })),
    h('dl', { class: 'buffer-key' },
      h('div', {}, h('dt', {}, h('span', { class: 'key usable' }), 'Accessible'), h('dd', {}, `${r.accessibleSteps} ${r.unit}`)),
      h('div', {}, h('dt', {}, h('span', { class: 'key paper' }), 'Reported'), h('dd', {}, `${r.nominalSteps} ${r.unit}`))),
    h('p', { class: 'meta' }, h('strong', {}, 'Why the gap? '), r.whyDifferent),
    h('span', { class: 'tag example' }, 'Illustrative values'));
}

function fillOut(body) {
  const st = story();
  const s = scenario(false);
  const run = simulate(s);
  const box = h('div', {});
  lineChart(box, {
    series: [{ name: 'Buffer left', color: COLOUR.none, values: run.steps.map((x) => x.reserve / 100) }],
    stepName: st.step,
    yLabel: `Accessible buffer remaining (${st.step}s of normal supply)`,
    band: { from: s.shockStart, to: s.shockStart + s.duration, label: 'Shock period' },
    markers: run.reserveEmptyStep !== null ? [{ x: run.reserveEmptyStep, label: 'Exhausted' }] : [],
    summary: emptySentence(run, s),
  });

  const side = [
    h('h3', {}, 'Projection with no additional action'),
    h('p', { class: 'big' }, emptySentence(run, s)),
    h('p', {}, unmetSentence(run)),
    h('span', { class: 'tag example' }, 'Illustrative values'),
    tableToggle([cap(st.step), 'Buffer left', 'Shortfall'],
      run.steps.map((x) => [x.t, (x.reserve / 100).toFixed(1), (x.unmet / 100).toFixed(2)]),
      `Buffer and shortfall in ${st.step}s of normal supply.`),
  ];

  if (reached(4, 1)) {
    // Severity and duration are shared by the whole board: changing them here
    // redraws the sentence, the cascade and the stress test too.
    const pick = (name, label, options, current, onpick) => h('fieldset', { class: 'segments no-print' },
      h('legend', {}, label),
      h('div', { class: 'seg-row' }, ...options.map(([value, text]) => h('label', { class: 'seg' },
        h('input', { type: 'radio', name, value, id: `${name}-${value}`, checked: value === current,
          onchange: () => { onpick(value); render({ focus: false }); document.getElementById(`${name}-${value}`)?.focus({ preventScroll: true }); } }),
        h('span', {}, text)))));
    const compare = st.severity.map((x) => {
      const r2 = simulate({ ...s, lossPct: x.lossPct });
      const mine = x.id === state.severity;
      return h('li', { class: mine ? 'selected' : '' }, h('strong', {}, `${x.label}${mine ? ' (selected)' : ''}: `),
        r2.reserveEmptyStep !== null ? `buffer exhausted ${at(r2.reserveEmptyStep)}.` : 'buffer lasts through the shock.');
    });
    side.push(mark(h('div', { class: 'out-controls' },
      pick('out-sev', 'Severity', st.severity.map((x) => [x.id, x.label]), state.severity, (v) => { state.severity = v; }),
      pick('out-dur', 'Duration', st.durations.map((x) => [String(x.steps), x.label]), String(state.duration), (v) => { state.duration = Number(v); }),
      h('h3', {}, `All severities, lasting ${dur().label}`),
      h('ul', { class: 'bullet-list compare-list' }, ...compare)), 4, 1));
  }
  put(body, h('div', { class: 'out-grid' }, h('div', { class: 'out-chart' }, box), h('div', { class: 'out-side' }, ...side)));
}

function fillMon(body) {
  if (!MON) {
    put(body, h('p', { class: 'meta' }, 'Connecting to official sources…'));
    return;
  }
  const { feeds } = scenarioFeeds();
  const when = MON.releasedAt ? formatDate(MON.releasedAt) : null;
  const status = MON.origin === 'live'
    ? `Observed values, collected from official sources by the Canada Food System Observatory. Latest release: ${when}.`
    : MON.origin === 'snapshot'
      ? `The live feed could not be reached just now, so these are the last saved readings (release of ${when}).`
      : 'Monitoring data could not be loaded. This panel will fill when the connection returns.';

  const cards = feeds.map((id) => {
    const cfg = MON.config.feeds[id];
    const f = MON.byId[id];
    let text = f?.text ?? 'No reading available from this source at the moment.';
    let screen = f?.screenLabel ?? null;
    if (id === 'weather_alerts' && MON.weather) {
      text = `${MON.weather.total} weather alerts were in effect across Canada when this page opened, including ${MON.weather.warnings} warnings.`;
      screen = 'Checked live with Environment and Climate Change Canada';
    }
    const late = id === 'weather_alerts' && MON.weather ? null : f?.late;
    return h('li', { class: `feed${f?.flagged ? ' flagged' : ''}${late ? ' late' : ''}` },
      h('div', { class: 'feed-head' }, h('h3', {}, cfg.label), h('span', { class: 'tag observed' }, 'Observed')),
      late ? h('p', { class: 'late-line', role: 'note' }, h('strong', {}, 'Out of date. '), late) : null,
      h('p', {}, text),
      f?.spark?.length > 2 ? sparkline(f.spark, `Recent trend in ${cfg.label.toLowerCase()}, oldest to latest`) : null,
      screen ? h('p', { class: 'screen-line' }, screen) : null,
      h('p', { class: 'meta' }, f?.periodLabel ? `Latest figure: ${f.periodLabel}. ` : '', 'Source: ', cfg.source));
  });

  let coverage = null;
  if (reached(3, 1)) {
    const { covered } = scenarioFeeds();
    const rows = story().indicators.map((i) => REG.indicators.find((r) => r.id === i.id));
    const yes = rows.filter((r) => covered.has(r.id));
    const no = rows.filter((r) => !covered.has(r.id));
    coverage = mark(h('div', { class: 'coverage' },
      h('h3', {}, `Live coverage: ${yes.length} of ${rows.length} indicators in this scenario`),
      h('div', { class: 'coverage-bar', role: 'img', 'aria-label': `${yes.length} of ${rows.length} indicators monitored automatically` },
        ...rows.map((r) => h('span', { class: covered.has(r.id) ? 'on' : 'off' }))),
      h('p', {}, h('strong', {}, 'Monitored automatically: '), yes.map((r) => r.name).join(', ') || 'none', '.'),
      h('p', {}, h('strong', {}, 'Not yet monitored: '), no.map((r) => r.name).join(', ') || 'none', '.')), 3, 1);
  }

  put(body,
    h('p', { class: 'mon-status' }, status),
    h('ul', { class: 'feeds' }, ...cards),
    coverage,
    h('p', { class: 'meta' }, 'Each reading is compared with the same period in past years. ',
      h('a', { href: MON.config.observatory.site }, 'More indicators in the Canada Food System Observatory'), '.'));
}

function fillCas(body) {
  const st = story();
  const s = scenario(false);
  const timed = cascadeTiming(simulate(s), s, st.cascade);
  const conf = reached(5, 1);
  put(body, 
    h('ol', { class: 'stages' }, ...timed.map((c) => h('li', { class: c.step === null ? 'not-reached' : '' },
      h('p', { class: 'when' }, c.step !== null ? cap(onStep(c.step)) : 'Not reached'),
      h('strong', {}, c.label),
      h('span', {}, c.detail),
      conf ? mark(h('span', { class: `tag ev-${c.evidence}` }, EVIDENCE[c.evidence]), 5, 1) : null))),
    h('p', { class: 'meta' }, 'Timing follows the no-action projection in the Buffer outlook panel.'));
}

function fillTest(body) {
  const st = story();
  const maxDecision = st.warningLead + state.duration;
  if (state.decision > maxDecision) state.decision = maxDecision;

  const out = h('output', { for: 'decision' }, decisionLabel());
  const chanceOut = h('output', { for: 'chance' }, `${Math.round(state.chance * 100)}%`);
  const controls = h('div', { class: 'test-controls' },
    h('fieldset', { class: 'picker' },
      h('legend', {}, 'Response option'),
      ...st.responses.map((r) => h('label', { class: 'pick' },
        h('input', { type: 'radio', name: 'response', value: r.id, checked: r.id === state.response,
          onchange: () => { state.response = r.id; scenarioChanged(); } }),
        h('span', {}, h('strong', {}, r.label), h('span', {}, r.description),
          h('span', { class: 'meta' }, `Replaces up to ${r.capacityPct}% of normal supply. Lead time ${stepWord(r.lead)}. Decision authority: ${r.authority}.`))))),
    h('div', { class: 'picker' },
      h('label', { for: 'decision' }, 'Decision date'),
      h('input', { type: 'range', id: 'decision', min: 0, max: maxDecision, step: 1, value: state.decision,
        oninput: (e) => { state.decision = Number(e.target.value); out.textContent = decisionLabel(); scenarioChanged(); } }),
      out,
      h('p', { class: 'meta' }, `${cap(st.step)} 0 is the first warning. The shock begins ${at(st.warningLead)}.`)),
    h('div', { class: 'picker-row' },
      selectBox('Severity', st.severity.map((x) => [x.id, x.label]), state.severity,
        (v) => { state.severity = v; scenarioChanged(); }),
      selectBox('Duration', st.durations.map((x) => [String(x.steps), x.label]), String(state.duration),
        (v) => { state.duration = Number(v); refreshSentence(); render({ focus: false }); })),
    reached(6, 3) ? mark(h('fieldset', { class: 'picker assumptions' },
      h('legend', {}, 'Assumptions to test'),
      h('label', { for: 'chance' }, 'Probability that the shock occurs'),
      h('input', { type: 'range', id: 'chance', min: 5, max: 100, step: 5, value: state.chance * 100,
        oninput: (e) => { state.chance = Number(e.target.value) / 100; chanceOut.textContent = `${e.target.value}%`; scenarioChanged(); } }),
      chanceOut,
      selectBox('Loss per unit of shortfall', [['0.5', 'Half the assumed value'], ['1', 'As assumed'], ['2', 'Double the assumed value']],
        String(state.lossScale), (v) => { state.lossScale = Number(v); scenarioChanged(); }, 'lossScale')), 6, 3) : null);

  const results = h('div', { class: 'test-results', 'aria-live': 'polite' });
  put(body, h('div', { class: 'test-grid' }, controls, results));
  fillTestResults(results);
}

function fillTestResults(box) {
  if (!box) return;
  const st = story();
  const base = scenario(false), plan = scenario(true);
  const rBase = simulate(base), rPlan = simulate(plan);
  const cBase = cost(rBase, base, econ()), cPlan = cost(rPlan, plan, econ());
  const parts = [h('span', { class: 'tag example' }, 'Illustrative values')];

  const running = (run) => { let sum = 0; return run.steps.map((x) => (sum += x.unmet) / 100); };
  const chartBox = h('div', {});
  lineChart(chartBox, {
    width: 600, rightMargin: 150,
    series: [
      { name: 'No additional action', color: COLOUR.none, values: running(rBase), dashed: true },
      { name: 'Your response', color: COLOUR.plan, values: running(rPlan) },
    ],
    stepName: st.step,
    yLabel: `Cumulative shortfall (${st.step}s of normal supply)`,
    band: { from: base.shockStart, to: base.shockStart + base.duration, label: 'Shock period' },
    markers: [{ x: state.decision, label: 'Decision' }],
    summary: `Cumulative shortfall over time. No additional action: ${unmetSentence(rBase)} Your response: ${unmetSentence(rPlan)}`,
  });
  parts.push(chartBox, h('div', { class: 'compare' },
    h('div', {}, h('h3', {}, 'No additional action'), h('p', {}, unmetSentence(rBase))),
    h('div', {}, h('h3', {}, 'Your response'), h('p', {}, unmetSentence(rPlan)))));

  if (reached(6, 1)) {
    const sweep = sweepDecisionStep(plan, econ());
    const saved = cBase.total - cPlan.total;
    const cheapest = sweep.rows.reduce((a, b) => (b.total < a.total - 1e-9 ? b : a));
    let deadline;
    if (sweep.lastFullStep === null) deadline = 'This response does not reduce the shortfall at any decision date in this scenario.';
    else {
      deadline = sweep.lastFullStep === 0
        ? `For the full benefit, this response must be decided at the first warning (${onStep(0)}).`
        : `For the full benefit, decide by ${onStep(sweep.lastFullStep)}.`;
      if (sweep.uselessFromStep !== null) deadline += ` From ${onStep(sweep.uselessFromStep)} the window is closed.`;
    }
    const max = Math.max(cBase.total, cPlan.total, 1);
    const bar = (label, c, cls) => h('div', { class: 'bar-row' },
      h('span', { class: 'bar-label' }, label),
      h('span', { class: 'bar-track' }, h('span', { class: `bar ${cls}`, style: `width:${(c.total / max) * 100}%` })),
      h('span', { class: 'bar-value' }, money(c.total)));
    let verdict = Math.abs(saved) < 0.5 ? 'Your response costs about the same as no additional action.'
      : saved > 0 ? `Your response costs ${money(saved)} less than no additional action.`
      : `Your response costs ${money(-saved)} more than no additional action. Anticipatory action does not always pay.`;
    if (cheapest.decisionStep !== state.decision && cheapest.total < cPlan.total - 0.5) {
      verdict += ` The lowest total cost comes from deciding ${at(cheapest.decisionStep)} (${money(cheapest.total)}).`;
    }
    parts.push(mark(h('div', { class: 'result-block' },
      h('h3', {}, 'Decision window'), h('p', { class: 'big' }, deadline),
      h('h3', {}, 'Total cost: losses plus response costs'),
      h('div', { class: 'bars' }, bar('No additional action', cBase, 'none'), bar('Your response', cPlan, 'plan')),
      h('p', {}, verdict),
      h('p', { class: 'meta' }, `Your response: ${money(cPlan.loss)} in shortfall losses, ${money(cPlan.procurement)} for replacement supply, ${money(cPlan.readiness)} in readiness costs.`),
      tableToggle(['Decision date', 'Shortfall', 'Total cost'],
        sweep.rows.map((r) => [cap(onStep(r.decisionStep)), fmtSteps(r.unmet), money(r.total)]),
        'The same response, tested at every possible decision date.', 'Results for every decision date')), 6, 1));
  }

  if (reached(6, 2)) {
    const l = ledger(cBase, cPlan);
    const line = (who, v, why) => h('tr', {},
      h('th', { scope: 'row' }, who, h('span', { class: 'meta' }, why)),
      h('td', { class: v > 0.05 ? 'gain' : v < -0.05 ? 'loss' : '' },
        v > 0.05 ? `Gains ${money(v)}` : v < -0.05 ? `Pays ${money(-v)}` : 'No change'));
    parts.push(mark(h('div', { class: 'result-block' },
      h('h3', {}, 'Who pays, and who benefits?'),
      h('table', { class: 'readings ledger compact' },
        h('caption', {}, 'Your response compared with no additional action'),
        h('tbody', {},
          line('Households and food users', l.households, 'Bear the losses from shortfalls'),
          line('Buyers and industry', l.buyers, 'Pay for replacement supply'),
          line('Public sector', l.publicPurse, 'Pays readiness costs in advance'),
          h('tr', { class: 'total' }, h('th', { scope: 'row' }, 'Net for society'),
            h('td', {}, l.net > 0.05 ? `Net gain of ${money(l.net)}` : l.net < -0.05 ? `Net loss of ${money(-l.net)}` : 'About even')))),
      h('p', { class: 'meta' }, 'This allocation is an assumption about who holds stock and who pays. A real assessment would agree it with the organisations involved.')), 6, 2));
  }

  if (reached(6, 3)) parts.push(mark(h('div', { class: 'result-block' }, h('h3', {}, 'If the shock may not happen'), ...uncertainty()), 6, 3));

  box.replaceChildren(...parts);
}

function uncertainty() {
  const st = story();
  const plan = scenario(true);
  if (state.decision >= st.warningLead) {
    return [h('p', {}, `Your decision date falls after the shock has begun, so there is no risk of a false alarm. Move the decision date before ${onStep(st.warningLead)} to test this question.`)];
  }
  const e = econ();
  const waitScenario = { ...plan, decisionStep: st.warningLead };
  const cEarly = cost(simulate(plan), plan, e);
  const cWait = cost(simulate(waitScenario), waitScenario, e);
  const x = expectedCosts(state.chance, cEarly.total, cWait.total, cEarly.readiness);
  const better = x.early < x.wait - 0.5 ? 'Acting now is the lower-cost choice.'
    : x.wait < x.early - 0.5 ? 'Waiting for confirmation is the lower-cost choice.'
    : 'The two choices cost about the same.';
  return [
    h('p', {}, `At a ${Math.round(state.chance * 100)}% probability, the expected cost of acting now is ${money(x.early)}. Waiting until the shock is confirmed costs ${money(x.wait)}. `, h('strong', {}, better)),
    h('p', { class: 'meta' }, x.breakEven === null
      ? 'With these values, waiting is the lower-cost choice at any probability.'
      : `Acting now becomes the lower-cost choice above a probability of about ${Math.round(x.breakEven * 100)}%. If the shock does not occur, the ${money(cEarly.readiness)} readiness cost is not recovered.`),
  ];
}

function fillSum(body) {
  const st = story();
  const base = scenario(false), plan = scenario(true);
  const rBase = simulate(base), rPlan = simulate(plan);
  const cBase = cost(rBase, base, econ()), cPlan = cost(rPlan, plan, econ());
  const sweep = sweepDecisionStep(plan, econ());
  const windowText = sweep.lastFullStep === null ? 'this response does not reduce the shortfall at any decision date'
    : sweep.lastFullStep === 0 ? `decide at the first warning (${onStep(0)}) for the full benefit`
      : `decide by ${onStep(sweep.lastFullStep)} for the full benefit`;
  const saved = cBase.total - cPlan.total;
  const flagged = MON ? scenarioFeeds().feeds.filter((f) => MON.byId[f]?.flagged).map((f) => MON.config.feeds[f].label) : [];
  const row = (term, ...text) => h('div', {}, h('dt', {}, term), h('dd', {}, ...text));
  put(body,
    h('dl', { class: 'summary' },
      row('Stress-test question', sentenceText()),
      row('Protected function', `${st.protectedNeed}.`),
      row('Accessible buffer', `${st.reserve.accessibleSteps} ${st.reserve.unit}, out of ${st.reserve.nominalSteps} reported.`),
      row('Live signals', flagged.length
        ? `${flagged.length} of ${scenarioFeeds().feeds.length} monitored readings are outside their usual range: ${flagged.join(', ').toLowerCase()}.`
        : 'No monitored reading is flagged as outside its usual range.', ' ', h('span', { class: 'tag observed' }, 'Observed')),
      row('With no additional action', `${emptySentence(rBase, base)} ${unmetSentence(rBase)}`),
      row('With your response', `${unmetSentence(rPlan)} Decision window: ${windowText}. `,
        Math.abs(saved) < 0.5 ? 'Total cost about the same as no additional action.'
          : saved > 0 ? `Total cost ${money(saved)} lower than no additional action.` : `Total cost ${money(-saved)} higher than no additional action.`),
      row('Resilience options', `${st.longTerm.map((o) => o.label).join('; ')}.`)),
    h('p', { class: 'meta' }, h('span', { class: 'tag example' }, 'Illustrative values'), ' Everything here is illustrative except the live signals.'));
}

function sentenceText() {
  const st = story();
  return `What happens to ${st.foodInSentence} in ${st.place} if ${st.shockLead} ${sev().description} for ${dur().label}, and we decide to ${lower(resp().label)} ${at(state.decision)}?`;
}

function fillRes(body) {
  put(body, h('ul', { class: 'cards' }, ...story().longTerm.map((o) => h('li', { class: 'card' },
    h('strong', {}, o.label), h('p', {}, o.detail),
    h('p', { class: 'meta' }, h('strong', {}, 'Trade-off: '), o.tradeoff)))));
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

/** Replace an element's content, skipping parts that are not shown yet. */
function put(el, ...parts) {
  el.replaceChildren(...parts.filter((x) => x !== null && x !== undefined && x !== false));
}

function decisionLabel() {
  const st = story();
  const d = state.decision;
  const when = d < st.warningLead ? 'before the shock begins'
    : d === st.warningLead ? `the ${st.step} the shock begins`
    : `${stepWord(d - st.warningLead)} after the shock begins`;
  return `${cap(onStep(d))} (${when})`;
}

function fmtSteps(units) {
  const v = units / 100;
  const shown = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
  return `${shown} ${shown === 1 ? story().step : `${story().step}s`}’ worth`;
}

function unmetSentence(run) {
  if (run.totalUnmet < 1e-6) return 'No shortfall: supply is fully maintained.';
  return `A shortfall of about ${fmtSteps(run.totalUnmet)} ${story().unmetPhrase}, beginning ${at(run.firstUnmetStep)}.`;
}

function emptySentence(run, s) {
  if (run.reserveEmptyStep === null) return 'The buffer lasts through the whole shock.';
  const after = run.reserveEmptyStep - s.shockStart + 1;
  return `The buffer is exhausted ${at(run.reserveEmptyStep)}, ${stepWord(after)} into the shock. From then on, supply falls short.`;
}

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.toLocaleDateString('en-CA', { dateStyle: 'long' });
  const time = d.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' });
  return `${day} (${time})`;
}

function selectBox(label, options, value, onchange, id = label.replace(/\W+/g, '-').toLowerCase()) {
  return h('div', { class: 'select' },
    h('label', { for: id }, label),
    h('select', { id, onchange: (e) => onchange(e.target.value) },
      ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));
}

function tableToggle(head, rows, caption, summary = 'Show as a table') {
  return h('details', { class: 'table-toggle' },
    h('summary', {}, summary),
    h('table', { class: 'readings numbers compact' },
      h('caption', {}, caption),
      h('thead', {}, h('tr', {}, ...head.map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, String(c))))))));
}
