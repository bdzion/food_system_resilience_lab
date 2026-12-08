/**
 * app.js — the guided stress test.
 *
 * The tour asks two questions, then walks through seven short steps. Each
 * step is made of "beats": small pieces that appear one at a time when the
 * reader presses Continue, so the page never shows more than the reader has
 * asked for.
 *
 * Content lives in data/*.json. Arithmetic lives in model.js. This file only
 * decides what to show and when.
 */

import { simulate, cost, sweepDecisionStep, ledger, expectedCosts, cascadeTiming } from './model.js';
import { lineChart } from './charts.js';
import { h, loadJSON, money, plural } from './util.js';

const COLOUR = { plan: '#0A8F86', none: '#B8562A' };

const STEPS = [
  { id: 'system', nav: 'System map', block: 'Supply-chain map' },
  { id: 'weak', nav: 'Vulnerability indicators', block: 'Indicator registry' },
  { id: 'today', nav: 'Current conditions', block: 'Data infrastructure' },
  { id: 'ahead', nav: 'Buffer outlook', block: 'Predictive models' },
  { id: 'cascade', nav: 'Cascading impacts', block: 'System interaction models' },
  { id: 'whatif', nav: 'Stress test', block: 'Decision-support models' },
  { id: 'prepare', nav: 'Building resilience', block: 'Resilience investment appraisal' },
];

const state = {
  screen: 'start', // start | q1 | q2 | tour
  interest: null,
  story: null,
  step: 0,
  beat: 0,
  furthest: 0,
  severity: null,
  duration: null,
  response: null,
  decision: null,
  lossScale: 1,
  chance: 0.6,
  choseWhatIf: false,
};

let DATA, REG;
const root = document.getElementById('app');

init();

async function init() {
  try {
    [DATA, REG] = await Promise.all([loadJSON('data/storylines.json'), loadJSON('data/indicators.json')]);
  } catch (err) {
    root.replaceChildren(h('p', { class: 'notice' },
      'The tour could not load its data files. If you opened this page straight from a folder, start a small local web server instead (see the README).'));
    return;
  }
  render();
}

/* ---------- helpers that read the current scenario ---------- */

const story = () => state.story;
const sev = () => story().severity.find((s) => s.id === state.severity);
const dur = () => story().durations.find((d) => d.steps === state.duration);
const resp = () => story().responses.find((r) => r.id === state.response);
const econ = () => ({ ...story().economics, lossMultiplier: story().economics.lossMultiplier * state.lossScale });
const stepWord = (n) => plural(n, story().step);
const onStep = (t) => `${story().step} ${t}`;
const prep = () => (story().step === 'day' ? 'on' : 'in');
const at = (t) => `${prep()} ${onStep(t)}`; // "on day 8" or "in week 15"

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
  state.story = st;
  state.severity = st.defaults.severity;
  state.duration = st.defaults.duration;
  state.response = st.defaults.response;
  state.decision = st.warningLead + Math.round(st.defaults.duration / 3);
  state.step = 0; state.beat = 0; state.furthest = 0;
  state.lossScale = 1; state.chance = 0.6; state.choseWhatIf = false;
  state.screen = 'tour';
}

/* ---------- top-level render ---------- */

function render(focus = true) {
  const view =
    state.screen === 'start' ? startScreen()
    : state.screen === 'q1' ? questionOne()
    : state.screen === 'q2' ? questionTwo()
    : tour();
  root.replaceChildren(view);
  if (focus) {
    const target = root.querySelector('[data-focus]');
    if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
  }
}

function go(patch, opts = {}) {
  Object.assign(state, patch);
  render();
  if (!opts.keepScroll) window.scrollTo({ top: 0 });
}

/* ---------- the sentence that builds itself ---------- */

function sentence() {
  const blank = (text, filled) => h('span', { class: filled ? 'slot filled' : 'slot' }, filled ? text : ' ');
  const interest = DATA.interests.find((i) => i.id === state.interest);
  const st = state.story;
  const parts = [
    'I want to explore ', blank(interest?.label.toLowerCase(), !!interest), '. ',
    'What happens to ', blank(st?.foodInSentence, !!st), ' in ', blank(st?.place, !!st),
    ' if ', blank(st?.event, !!st),
  ];
  const showWhatIf = st && state.choseWhatIf;
  if (st && state.furthest >= 3) {
    parts.push(' for ', blank(dur().label, true));
  }
  if (showWhatIf) {
    parts.push(', and we decide to ', blank(lower(resp().label), true), ` ${prep()} `, blank(onStep(state.decision), true));
  }
  parts.push('?');
  return h('p', { class: 'sentence', 'aria-label': 'Your scenario so far' }, ...parts);
}

/* ---------- opening screens ---------- */

function startScreen() {
  return h('section', { class: 'start' },
    h('h1', { 'data-focus': '' }, 'Shocks to the food system are inevitable. Crises are not.'),
    h('p', { class: 'lede' },
      'What separates the two is the buffers in place and how early we act. This site builds one food-system stress test with you, one step at a time. You choose the food and the shock.'),
    h('p', {}, h('button', { class: 'btn primary', onclick: () => go({ screen: 'q1' }) }, 'Start the stress test')),
    h('ul', { class: 'bullet-list facts' },
      h('li', {}, 'Seven short steps, about five minutes'),
      h('li', {}, 'No modelling background needed'),
      h('li', {}, 'Illustrative values: a working model of the method, not a forecast')),
  );
}

function questionOne() {
  return h('section', { class: 'question' },
    sentence(),
    h('p', { class: 'count' }, 'Question 1 of 2'),
    h('h1', { 'data-focus': '' }, 'What would you like to explore?'),
    h('div', { class: 'options' }, ...DATA.interests.map((i) =>
      h('button', { class: 'option', onclick: () => go({ interest: i.id, screen: 'q2' }) },
        h('strong', {}, i.label), h('span', {}, i.hint)))),
    h('p', {}, h('button', { class: 'btn quiet', onclick: () => go({ screen: 'start' }) }, 'Back')),
  );
}

function questionTwo() {
  const interest = DATA.interests.find((i) => i.id === state.interest);
  const built = interest.storylines.map((id) => DATA.storylines.find((s) => s.id === id));
  return h('section', { class: 'question' },
    sentence(),
    h('p', { class: 'count' }, 'Question 2 of 2'),
    h('h1', { 'data-focus': '' }, 'Which shock do you want to test?'),
    h('div', { class: 'options' },
      ...built.map((s) => h('button', { class: 'option', onclick: () => { chooseStory(s.id); go({}); } },
        h('strong', {}, s.option), h('span', {}, s.optionHint))),
      ...interest.planned.map((label) => h('div', { class: 'option planned' },
        h('strong', {}, label), h('span', {}, 'Planned for a later version.')))),
    h('p', {}, h('button', { class: 'btn quiet', onclick: () => go({ screen: 'q1' }) }, 'Back')),
  );
}

/* ---------- the tour shell ---------- */

function tour() {
  const def = STEPS[state.step];
  const beats = BUILDERS[def.id]();
  const shown = Math.min(state.beat, beats.length - 1);
  const isLastBeat = shown >= beats.length - 1;
  const isLastStep = state.step === STEPS.length - 1;

  const rail = h('nav', { class: 'rail', 'aria-label': 'Steps in this tour' },
    h('p', { class: 'rail-count' }, `Step ${state.step + 1} of ${STEPS.length}`),
    h('ol', {}, ...STEPS.map((s, i) => {
      const reachable = i <= state.furthest;
      const cls = i === state.step ? 'current' : reachable ? 'done' : 'todo';
      return h('li', { class: cls },
        reachable && i !== state.step
          ? h('button', { onclick: () => go({ step: i, beat: 99 }) }, s.nav)
          : h('span', { ...(i === state.step ? { 'aria-current': 'step' } : {}) }, s.nav));
    })),
    h('button', { class: 'btn quiet small', onclick: () => go({ screen: 'q1', story: null, interest: null }) }, 'Start again'));

  const advance = () => {
    if (!isLastBeat) {
      state.beat = shown + 1;
      render(false);
      const fresh = root.querySelectorAll('.beat');
      fresh[fresh.length - 1]?.scrollIntoView({ behavior: prefersCalm() ? 'auto' : 'smooth', block: 'center' });
    } else if (!isLastStep) {
      const next = state.step + 1;
      go({ step: next, beat: 0, furthest: Math.max(state.furthest, next) });
    }
  };

  const controls = h('div', { class: 'controls' },
    state.step > 0 ? h('button', { class: 'btn quiet', onclick: () => go({ step: state.step - 1, beat: 99 }) }, 'Back') : null,
    isLastBeat && isLastStep ? null
      : h('button', { class: 'btn primary', onclick: advance },
        isLastBeat ? `Next: ${STEPS[state.step + 1].nav}` : 'Continue'),
    !isLastBeat ? h('span', { class: 'more' }, `${beats.length - 1 - shown} more on this step`) : null);

  return h('div', { class: 'tour' },
    h('div', { class: 'sentence-band' }, sentence()),
    h('div', { class: 'tour-grid' },
      rail,
      h('article', { class: 'stage' },
        ...beats.slice(0, shown + 1).map((b, i) => h('div', { class: i === shown && shown > 0 && state.beat !== 99 ? 'beat new' : 'beat' }, b)),
        controls)));
}

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const example = () => h('span', { class: 'tag example' }, 'Illustrative values');

/* ---------- step builders: each returns an array of beats ---------- */

const BUILDERS = {
  system() {
    const st = story();
    const entry = st.chain.find((c) => c.entry);
    const chain = (highlight) => h('ol', { class: 'chain' }, ...st.chain.map((c) =>
      h('li', { class: highlight && c.entry ? 'entry' : '' },
        h('strong', {}, c.label), h('span', {}, c.detail),
        highlight && c.entry ? h('em', {}, 'Shock enters here') : null)));
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, `How does ${st.foodInSentence} reach people?`),
        h('p', { class: 'lede' }, 'Food moves through a chain of links, from farm inputs to households. A shock at one link can travel down the chain.'),
        chain(false)),
      h('div', {},
        h('h2', {}, 'Where the shock enters'),
        h('p', {}, `In this scenario, ${st.event}. The shock enters the chain at `, h('strong', {}, entry.label.toLowerCase()), '. Where much of the flow depends on a single route, supplier or facility, that link is a chokepoint: there is little backup if it fails.'),
        chain(true)),
      h('div', { class: 'callout' },
        h('h2', {}, 'The function to protect'),
        h('p', { class: 'big' }, `${st.protectedNeed}.`),
        h('p', {}, 'Each later step measures the system against this one function. A full assessment would track several functions, for different groups of people and places.')),
    ];
  },

  weak() {
    const st = story();
    const order = ['pressure', 'exposure', 'absorb', 'adapt', 'ready', 'change', 'outcome'];
    const mine = st.indicators.map((i) => ({ ...REG.indicators.find((r) => r.id === i.id), ...i }));
    const groups = order.map((role) => ({ role, items: mine.filter((i) => i.role === role) })).filter((g) => g.items.length);
    const beats = [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'Where is this chain vulnerable?'),
        h('p', { class: 'lede' }, 'Vulnerability depends on how exposed the chain is to the shock, how sensitive it is, and the capacities it can draw on. Each is tracked by indicators: measures that can be observed and updated.'),
        h('p', {}, `This scenario uses ${mine.length} indicators. The full registry has ${REG.indicators.length}. `,
          h('a', { href: 'indicators.html' }, 'View the indicator registry'), '.')),
    ];
    groups.forEach((g) => {
      const role = REG.roles[g.role];
      beats.push(h('div', {},
        h('h2', {}, role.label),
        h('p', {}, role.description),
        h('ul', { class: 'cards' }, ...g.items.map((i) => h('li', { class: 'card' },
          h('strong', {}, i.name),
          h('p', {}, i.question),
          h('p', { class: 'meta' }, 'Candidate source: ', i.source),
          h('span', { class: `tag avail-${i.availability}` }, REG.availabilityLabels[i.availability]))))));
    });
    return beats;
  },

  today() {
    const st = story();
    const mine = st.indicators.map((i) => ({ ...REG.indicators.find((r) => r.id === i.id), ...i }));
    const words = { holding: 'Stable', thinning: 'Watch', low: 'Elevated risk', unknown: 'No data' };
    const unknown = mine.filter((i) => i.status === 'unknown').length;
    const r = st.reserve;
    const pct = (r.accessibleSteps / r.nominalSteps) * 100;
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'What are current conditions?'),
        h('p', { class: 'lede' }, 'Each indicator now has a reading and a status.'),
        example(),
        h('table', { class: 'readings' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Indicator'), h('th', {}, 'Reading'), h('th', {}, 'Status'))),
          h('tbody', {}, ...mine.map((i) => h('tr', {},
            h('th', { scope: 'row' }, i.name, h('span', { class: 'meta' }, i.note)),
            h('td', {}, i.value),
            h('td', {}, h('span', { class: `status ${i.status}` }, words[i.status]))))))),
      h('div', { class: 'callout' },
        h('h2', {}, 'No data is not the same as no risk'),
        h('p', {}, `${unknown} of these ${mine.length} indicators ${unknown === 1 ? 'has' : 'have'} no reading. The measures that matter most for buffers, such as how much stock can actually be used, are often the ones nobody collects. A sound assessment reports these gaps rather than hiding them.`)),
      h('div', {},
        h('h2', {}, 'Reported buffer and accessible buffer'),
        h('p', {}, 'A buffer is anything that buys time when supply is cut: stocks, spare storage, savings, backup power. What counts is the accessible part: the share that can reach the people who need it, in time.'),
        example(),
        h('div', { class: 'buffer' },
          h('p', { class: 'buffer-name' }, r.name),
          h('div', { class: 'buffer-bar', role: 'img', 'aria-label': `Reported ${r.nominalSteps} ${r.unit}; accessible ${r.accessibleSteps}.` },
            h('div', { class: 'usable', style: `width:${pct}%` })),
          h('dl', { class: 'buffer-key' },
            h('div', {}, h('dt', {}, h('span', { class: 'key paper' }), 'Reported'), h('dd', {}, `${r.nominalSteps} ${r.unit}`)),
            h('div', {}, h('dt', {}, h('span', { class: 'key usable' }), 'Accessible'), h('dd', {}, `${r.accessibleSteps} ${r.unit}`)))),
        h('p', {}, h('strong', {}, 'Why the gap? '), r.whyDifferent)),
    ];
  },

  ahead() {
    const st = story();
    const s = scenario(false);
    const run = simulate(s);
    const chartBox = h('div', {});
    queueMicrotask(() => lineChart(chartBox, {
      series: [{ name: 'Buffer remaining', color: COLOUR.none, values: run.steps.map((x) => x.reserve / 100) }],
      stepName: st.step,
      yLabel: `Buffer remaining (${st.step}s of normal supply)`,
      band: { from: s.shockStart, to: s.shockStart + s.duration, label: 'Shock period' },
      markers: run.reserveEmptyStep !== null ? [{ x: run.reserveEmptyStep, label: 'Exhausted' }] : [],
      summary: emptySentence(run, s),
    }));
    const other = st.severity.filter((x) => x.id !== state.severity).map((x) => {
      const r2 = simulate({ ...s, lossPct: x.lossPct });
      return h('li', {}, h('strong', {}, `${x.label}: `),
        r2.reserveEmptyStep !== null ? `the buffer is exhausted ${at(r2.reserveEmptyStep)}.` : 'the buffer lasts through the shock.');
    });
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'If the shock arrives, how long will the buffer last?'),
        h('p', { class: 'lede' }, 'This step projects the buffer forward. The clock starts when the first warning arrives.'),
        h('ol', { class: 'timeline' },
          h('li', {}, h('strong', {}, `${cap(st.step)} 0`), h('span', {}, `A warning arrives. ${st.warningText}`)),
          h('li', {}, h('strong', {}, `${cap(onStep(s.shockStart))}`), h('span', {}, `The shock begins: ${sev().description}.`)),
          h('li', {}, h('strong', {}, `${cap(onStep(s.shockStart + s.duration))}`), h('span', {}, `Supply returns to normal after ${dur().label}.`))),
        h('p', { class: 'meta' }, 'These are starting assumptions. You can change them in the stress test (step 6).')),
      h('div', {},
        h('h2', {}, 'With no additional action'),
        example(),
        chartBox,
        h('p', { class: 'big' }, emptySentence(run, s)),
        tableToggle(['', 'Buffer remaining', 'Shortfall'].map((x, i) => (i ? x : cap(st.step))),
          run.steps.map((x) => [x.t, (x.reserve / 100).toFixed(1), (x.unmet / 100).toFixed(2)]),
          `Buffer and shortfall are in ${st.step}s of normal supply.`)),
      h('div', {},
        h('h2', {}, 'Under a milder or more severe shock'),
        h('ul', { class: 'bullet-list' }, ...other),
        h('p', {}, 'A full system would give a range for each projection, and would test past projections against what actually happened.')),
    ];
  },

  cascade() {
    const st = story();
    const s = scenario(false);
    const timed = cascadeTiming(simulate(s), s, st.cascade);
    const evidence = { documented: 'Documented in past events', plausible: 'Plausible, limited evidence', judgement: 'Analytical judgement' };
    const beats = [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'How do the impacts cascade?'),
        h('p', { class: 'lede' }, 'Shocks rarely stay where they start. When one link fails, it puts pressure on the next. This is the likely sequence if no one acts.'),
        example()),
    ];
    timed.forEach((c, i) => {
      beats.push(h('div', { class: 'cascade-stage' },
        h('p', { class: 'when' }, c.step !== null ? cap(onStep(c.step)) : 'Not reached'),
        h('div', {},
          h('h2', {}, `${i + 1}. ${c.label}`),
          h('p', {}, c.detail),
          c.step === null ? h('p', { class: 'meta' }, 'In this scenario the buffer holds long enough that this stage is not reached.') : null,
          h('span', { class: `tag ev-${c.evidence}` }, evidence[c.evidence]))));
    });
    beats.push(h('div', { class: 'callout' },
      h('h2', {}, 'Confidence in each stage'),
      h('p', {}, 'Each stage is labelled by the strength of its evidence. In a full system, every link would cite the records or studies behind it, and its timing would come from data rather than a simple rule.')));
    return beats;
  },

  whatif() {
    const st = story();
    const live = h('div', { class: 'live', 'aria-live': 'polite' });
    const more = h('div', {});
    const deeper = h('div', {});

    const update = () => {
      state.choseWhatIf = true;
      const band = document.querySelector('.sentence-band');
      if (band) band.replaceChildren(sentence());
      live.replaceChildren(...results());
      more.replaceChildren(...payers());
      deeper.replaceChildren(...goDeeper(update));
    };

    const maxDecision = st.warningLead + state.duration;
    if (state.decision > maxDecision) state.decision = maxDecision;

    const responsePicker = h('fieldset', { class: 'picker' },
      h('legend', {}, 'Response option'),
      ...st.responses.map((r) => h('label', { class: 'pick' },
        h('input', { type: 'radio', name: 'response', value: r.id, checked: r.id === state.response,
          onchange: () => { state.response = r.id; update(); } }),
        h('span', {}, h('strong', {}, r.label), h('span', {}, r.description),
          h('span', { class: 'meta' }, `Replaces up to ${r.capacityPct}% of normal supply. Lead time: ${stepWord(r.lead)} from decision to delivery. Decision authority: ${r.authority}.`)))));

    const slider = h('input', { type: 'range', id: 'decision', min: 0, max: maxDecision, step: 1, value: state.decision,
      oninput: (e) => { state.decision = Number(e.target.value); out.textContent = decisionLabel(); update(); } });
    const out = h('output', { for: 'decision' }, decisionLabel());
    const whenPicker = h('div', { class: 'picker' },
      h('label', { for: 'decision' }, 'Decision date'),
      slider, out,
      h('p', { class: 'meta' }, `${cap(st.step)} 0 is the first warning. The shock begins ${at(st.warningLead)}.`));

    const shockPicker = h('div', { class: 'picker-row' },
      selectBox('Severity', st.severity.map((x) => [x.id, `${x.label}: ${x.description}`]), state.severity,
        (v) => { state.severity = v; update(); }),
      selectBox('Duration', st.durations.map((x) => [String(x.steps), x.label]), String(state.duration),
        (v) => { state.duration = Number(v); go({ beat: state.beat }, { keepScroll: true }); }));

    queueMicrotask(update);

    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'Stress test: compare responses'),
        h('p', { class: 'lede' }, 'Choose a response and a decision date. The same shock is run twice: once with no additional action, and once with your response.'),
        example(),
        responsePicker, whenPicker, live),
      h('div', {},
        h('h2', {}, 'Change the shock'),
        h('p', {}, 'A response that works for one shock may fail under a more severe or longer one.'),
        shockPicker),
      h('div', {},
        h('h2', {}, 'Who pays, and who benefits?'),
        h('p', {}, 'Anticipatory action does not save a single pot of money. It moves costs between groups. The group that pays to prepare is often not the group that avoids the loss.'),
        more),
      h('div', {},
        h('h2', {}, 'Testing the uncertainty'),
        deeper),
    ];
  },

  prepare() {
    const st = story();
    const base = scenario(false), plan = scenario(true);
    const rBase = simulate(base), rPlan = simulate(plan);
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'How could the system become more resilient?'),
        h('p', { class: 'lede' }, 'Anticipatory action limits the damage from one shock. Transformative change reduces the vulnerability itself. Each option has a cost, often paid every year but needed only in a bad one.'),
        h('ul', { class: 'cards' }, ...st.longTerm.map((o) => h('li', { class: 'card' },
          h('strong', {}, o.label), h('p', {}, o.detail),
          h('p', { class: 'meta' }, h('strong', {}, 'Trade-off: '), o.tradeoff))))),
      h('div', { class: 'callout brief' },
        h('h2', {}, 'Scenario summary'),
        example(),
        h('dl', {},
          row('Stress-test question', sentenceText()),
          row('Protected function', `${st.protectedNeed}.`),
          row('Accessible buffer', `${st.reserve.accessibleSteps} ${st.reserve.unit} (${st.reserve.nominalSteps} reported).`),
          row('No additional action', unmetSentence(rBase)),
          row('Your response', unmetSentence(rPlan)),
          row('Resilience options', st.longTerm.map((o) => o.label).join('; ') + '.')),
        h('p', {}, h('button', { class: 'btn quiet', onclick: () => window.print() }, 'Print summary'))),
      h('div', {},
        h('h2', {}, 'From prototype to full system'),
        h('p', {}, 'Each step of this tour corresponds to one component of a full assessment system. Here each component is simple and uses illustrative values. The blueprint describes what each would become.'),
        h('table', { class: 'readings' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Step'), h('th', {}, 'Component in a full system'))),
          h('tbody', {}, ...STEPS.map((s, i) => h('tr', {}, h('th', { scope: 'row' }, `${i + 1}. ${s.nav}`), h('td', {}, s.block))))),
        h('p', {}, h('a', { class: 'btn primary', href: 'blueprint.html' }, 'View the blueprint'),
          ' ', h('button', { class: 'btn quiet', onclick: () => go({ screen: 'q1', story: null, interest: null }) }, 'Test another scenario'))),
    ];
  },
};

/* ---------- what-if result panels ---------- */

function results() {
  const st = story();
  const base = scenario(false), plan = scenario(true);
  const rBase = simulate(base), rPlan = simulate(plan);
  const cBase = cost(rBase, base, econ()), cPlan = cost(rPlan, plan, econ());
  const sweep = sweepDecisionStep(plan, econ());
  const saved = cBase.total - cPlan.total;
  const cheapest = sweep.rows.reduce((a, b) => (b.total < a.total - 1e-9 ? b : a));

  const chartBox = h('div', {});
  const running = (run) => { let sum = 0; return run.steps.map((x) => (sum += x.unmet) / 100); };
  queueMicrotask(() => lineChart(chartBox, {
    series: [
      { name: 'No additional action', color: COLOUR.none, values: running(rBase), dashed: true },
      { name: 'Your response', color: COLOUR.plan, values: running(rPlan) },
    ],
    stepName: st.step,
    yLabel: `Cumulative shortfall (${st.step}s of normal supply)`,
    band: { from: base.shockStart, to: base.shockStart + base.duration, label: 'Shock period' },
    markers: [{ x: state.decision, label: 'Decision' }],
    summary: `Cumulative shortfall over time. No additional action: ${unmetSentence(rBase)} Your response: ${unmetSentence(rPlan)}`,
  }));

  const max = Math.max(cBase.total, cPlan.total, 1);
  const bar = (label, c, cls) => h('div', { class: 'bar-row' },
    h('span', { class: 'bar-label' }, label),
    h('span', { class: 'bar-track' }, h('span', { class: `bar ${cls}`, style: `width:${(c.total / max) * 100}%` })),
    h('span', { class: 'bar-value' }, money(c.total)));

  let deadline;
  if (sweep.lastFullStep === null) {
    deadline = 'In this scenario this response does not reduce the shortfall at any decision date.';
  } else {
    deadline = sweep.lastFullStep === 0
      ? `Decision window: the full benefit of this response requires a decision at the first warning (${onStep(0)}).`
      : `Decision window: to get the full benefit of this response, decide by ${onStep(sweep.lastFullStep)}.`;
    if (sweep.uselessFromStep !== null) deadline += ` From ${onStep(sweep.uselessFromStep)} the window is closed: the response would arrive too late to help.`;
  }

  let verdict;
  if (Math.abs(saved) < 0.5) verdict = 'With these illustrative values, your response costs about the same as no additional action.';
  else if (saved > 0) verdict = `With these illustrative values, your response costs ${money(saved)} less than no additional action.`;
  else verdict = `With these illustrative values, your response costs ${money(-saved)} more than no additional action. Anticipatory action does not always pay.`;

  const notes = [];
  if (cheapest.decisionStep !== state.decision && cheapest.total < cPlan.total - 0.5) {
    notes.push(`The lowest total cost comes from deciding ${at(cheapest.decisionStep)} (${money(cheapest.total)}).`);
  }
  if (cheapest.decisionStep > 0 && sweep.rows[0].total > cheapest.total + 0.5) {
    notes.push('The earliest decision is not always the cheapest. Acting at once means paying for replacement supply while the buffer could still cover the gap, although it leaves more buffer for the next shock.');
  }

  return [
    chartBox,
    h('div', { class: 'compare' },
      h('div', {}, h('h3', {}, 'No additional action'), h('p', {}, unmetSentence(rBase)),
        h('p', { class: 'meta' }, `Buffer remaining at the end: ${fmtSteps(rBase.endReserve)}.`)),
      h('div', {}, h('h3', {}, 'Your response'), h('p', {}, unmetSentence(rPlan)),
        h('p', { class: 'meta' }, `Buffer remaining at the end: ${fmtSteps(rPlan.endReserve)}.`))),
    h('p', { class: 'big' }, deadline),
    h('h3', {}, 'Total cost: losses plus response costs'),
    h('div', { class: 'bars' }, bar('No additional action', cBase, 'none'), bar('Your response', cPlan, 'plan')),
    h('p', {}, verdict, ' ', ...notes.map((n) => h('span', {}, n, ' '))),
    h('p', { class: 'meta' },
      `Your response: ${money(cPlan.loss)} in shortfall losses, ${money(cPlan.procurement)} for replacement supply, ${money(cPlan.readiness)} in readiness costs.`),
    tableToggle(['Decision date', 'Shortfall', 'Total cost'],
      sweep.rows.map((r) => [cap(onStep(r.decisionStep)), fmtSteps(r.unmet), money(r.total)]),
      'The same response, tested at every possible decision date.', 'Results for every decision date'),
  ];
}

function payers() {
  const base = scenario(false), plan = scenario(true);
  const cBase = cost(simulate(base), base, econ()), cPlan = cost(simulate(plan), plan, econ());
  const l = ledger(cBase, cPlan);
  const line = (who, v, why) => h('tr', {},
    h('th', { scope: 'row' }, who, h('span', { class: 'meta' }, why)),
    h('td', { class: v > 0.05 ? 'gain' : v < -0.05 ? 'loss' : '' },
      v > 0.05 ? `Gains ${money(v)}` : v < -0.05 ? `Pays ${money(-v)}` : 'No change'));
  return [
    example(),
    h('table', { class: 'readings ledger' },
      h('caption', {}, 'Your response compared with no additional action'),
      h('tbody', {},
        line('Households and food users', l.households, 'Bear the losses from shortfalls'),
        line('Buyers and industry', l.buyers, 'Pay for replacement supply'),
        line('Public sector', l.publicPurse, 'Pays readiness costs in advance'),
        h('tr', { class: 'total' }, h('th', { scope: 'row' }, 'Net for society'),
          h('td', {}, l.net > 0.05 ? `Net gain of ${money(l.net)}` : l.net < -0.05 ? `Net loss of ${money(-l.net)}` : 'About even')))),
    h('p', { class: 'meta' }, 'This allocation is an assumption about who holds stock and who pays. A real assessment would agree it with the organisations involved.'),
  ];
}

function goDeeper(update) {
  const st = story();
  const plan = scenario(true);
  const e = econ();
  const beforeShock = state.decision < st.warningLead;
  const out = [];

  // 1. What if the shock may not happen?
  const box1 = h('details', { class: 'deeper' }, h('summary', {}, 'What if the shock may not happen?'));
  if (!beforeShock) {
    box1.append(h('p', {}, `Your decision date falls after the shock has begun, so there is no risk of a false alarm. Move the decision date before ${onStep(st.warningLead)} to explore this question.`));
  } else {
    const waitScenario = { ...plan, decisionStep: st.warningLead };
    const cEarly = cost(simulate(plan), plan, e);
    const cWait = cost(simulate(waitScenario), waitScenario, e);
    const result = h('div', {});
    const paint = () => {
      const x = expectedCosts(state.chance, cEarly.total, cWait.total, cEarly.readiness);
      const better = x.early < x.wait - 0.5 ? 'Acting now is the lower-cost choice.' : x.wait < x.early - 0.5 ? 'Waiting for confirmation is the lower-cost choice.' : 'The two choices cost about the same.';
      result.replaceChildren(
        h('p', {}, `At a ${Math.round(state.chance * 100)}% probability, the expected cost of acting now is ${money(x.early)}; the expected cost of waiting until the shock is confirmed is ${money(x.wait)}. `, h('strong', {}, better)),
        h('p', { class: 'meta' }, x.breakEven === null
          ? 'With these values, waiting is the lower-cost choice at any probability.'
          : `Acting now becomes the lower-cost choice above a probability of about ${Math.round(x.breakEven * 100)}%. If the shock does not occur, the ${money(cEarly.readiness)} readiness cost is not recovered.`));
    };
    const label = h('output', {}, `${Math.round(state.chance * 100)}%`);
    box1.append(
      h('p', {}, 'Warnings can be wrong. If we prepare and the shock does not come, the readiness cost is lost. If we wait for certainty, the decision window narrows.'),
      h('label', { for: 'chance' }, 'Probability that the shock occurs'),
      h('input', { type: 'range', id: 'chance', min: 5, max: 100, step: 5, value: state.chance * 100,
        oninput: (ev) => { state.chance = Number(ev.target.value) / 100; label.textContent = `${ev.target.value}%`; paint(); } }),
      label, result);
    paint();
  }
  out.push(box1);

  // 2. How costly is a shortfall?
  const box2 = h('details', { class: 'deeper' }, h('summary', {}, 'What if a shortfall costs more, or less, than assumed?'),
    h('p', {}, 'The loss caused by a shortfall is the hardest value to pin down: no dataset records it directly. The sound approach is to state the assumption and test whether the result changes with it.'),
    selectBox('Loss per unit of shortfall', [['0.5', 'Half the assumed value'], ['1', 'As assumed'], ['2', 'Double the assumed value']],
      String(state.lossScale), (v) => { state.lossScale = Number(v); update(); }, 'lossScale'));
  if (state.lossScale !== 1) box2.open = true;
  out.push(box2);
  return out;
}

/* ---------- small pieces ---------- */

function decisionLabel() {
  const st = story();
  const d = state.decision;
  const when = d < st.warningLead ? 'before the shock begins' : d === st.warningLead ? `the ${st.step} the shock begins` : `${stepWord(d - st.warningLead)} after the shock begins`;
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

function sentenceText() {
  const st = story();
  return `What happens to ${st.foodInSentence} in ${st.place} if ${st.event} for ${dur().label}, and we decide to ${lower(resp().label)} ${at(state.decision)}?`;
}

function row(term, text) { return h('div', {}, h('dt', {}, term), h('dd', {}, text)); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function selectBox(label, options, value, onchange, id = label.replace(/\W+/g, '-').toLowerCase()) {
  return h('div', { class: 'select' },
    h('label', { for: id }, label),
    h('select', { id, onchange: (e) => onchange(e.target.value) },
      ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));
}

function tableToggle(head, rows, caption, summary = 'Show as a table') {
  return h('details', { class: 'table-toggle' },
    h('summary', {}, summary),
    h('table', { class: 'readings numbers' },
      h('caption', {}, caption),
      h('thead', {}, h('tr', {}, ...head.map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, String(c))))))));
}
