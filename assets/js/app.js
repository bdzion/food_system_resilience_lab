/**
 * app.js — the guided tour.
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
  { id: 'system', nav: 'The system', block: 'System map' },
  { id: 'weak', nav: 'Weak points', block: 'Indicator list' },
  { id: 'today', nav: 'Today', block: 'Data' },
  { id: 'ahead', nav: 'Looking ahead', block: 'Projection models' },
  { id: 'knock', nav: 'Knock-on effects', block: 'Interaction models' },
  { id: 'whatif', nav: 'What if', block: 'Decision models' },
  { id: 'prepare', nav: 'Preparing', block: 'Long-term change' },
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
    parts.push(', and we respond by choosing to ', blank(lower(resp().label), true), ` ${prep()} `, blank(onStep(state.decision), true));
  }
  parts.push('?');
  return h('p', { class: 'sentence', 'aria-label': 'Your scenario so far' }, ...parts);
}

/* ---------- opening screens ---------- */

function startScreen() {
  return h('section', { class: 'start' },
    h('h1', { 'data-focus': '' }, 'What would happen to our food supply if something went wrong?'),
    h('p', { class: 'lede' },
      'This short tour builds one “what if” with you, a step at a time. You choose the topic. Each screen adds one idea to the last.'),
    h('p', {}, h('button', { class: 'btn primary', onclick: () => go({ screen: 'q1' }) }, 'Start the tour')),
    h('ul', { class: 'plain-list facts' },
      h('li', {}, 'About five minutes'),
      h('li', {}, 'No technical background needed'),
      h('li', {}, 'Example numbers only: this is a working model of the idea, not a forecast')),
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
    h('h1', { 'data-focus': '' }, 'Which disruption do you want to test?'),
    h('div', { class: 'options' },
      ...built.map((s) => h('button', { class: 'option', onclick: () => { chooseStory(s.id); go({}); } },
        h('strong', {}, s.option), h('span', {}, s.optionHint))),
      ...interest.planned.map((label) => h('div', { class: 'option planned' },
        h('strong', {}, label), h('span', {}, 'Planned. Not built in this prototype.')))),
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
const example = () => h('span', { class: 'tag example' }, 'Example numbers');

/* ---------- step builders: each returns an array of beats ---------- */

const BUILDERS = {
  system() {
    const st = story();
    const entry = st.chain.find((c) => c.entry);
    const chain = (highlight) => h('ol', { class: 'chain' }, ...st.chain.map((c) =>
      h('li', { class: highlight && c.entry ? 'entry' : '' },
        h('strong', {}, c.label), h('span', {}, c.detail),
        highlight && c.entry ? h('em', {}, 'The disruption starts here') : null)));
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, `First, how does ${st.foodInSentence} reach people?`),
        h('p', { class: 'lede' }, 'Food passes through a chain of steps. A problem at one step can affect all the steps after it.'),
        chain(false)),
      h('div', {},
        h('h2', {}, 'Where the trouble starts'),
        h('p', {}, `In this scenario, ${st.event}. The problem enters the chain at `, h('strong', {}, entry.label.toLowerCase()), '.'),
        chain(true)),
      h('div', { class: 'callout' },
        h('h2', {}, 'What we want to protect'),
        h('p', { class: 'big' }, `${st.protectedNeed}.`),
        h('p', {}, 'Everything in the next steps is judged against this one need. A full assessment would look at several needs, for different groups of people and places.')),
    ];
  },

  weak() {
    const st = story();
    const order = ['pressure', 'exposure', 'absorb', 'adapt', 'ready', 'change', 'outcome'];
    const mine = st.indicators.map((i) => ({ ...REG.indicators.find((r) => r.id === i.id), ...i }));
    const groups = order.map((role) => ({ role, items: mine.filter((i) => i.role === role) })).filter((g) => g.items.length);
    const beats = [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'Where is this chain fragile?'),
        h('p', { class: 'lede' }, 'To find out, we ask a few plain questions. Each question is answered by something we can measure. These measures are called indicators.'),
        h('p', {}, `For this scenario we use ${mine.length} indicators. The full working list has ${REG.indicators.length}. `,
          h('a', { href: 'indicators.html' }, 'See the full list'), '.')),
    ];
    groups.forEach((g) => {
      const role = REG.roles[g.role];
      beats.push(h('div', {},
        h('h2', {}, role.label),
        h('p', {}, role.plain),
        h('ul', { class: 'cards' }, ...g.items.map((i) => h('li', { class: 'card' },
          h('strong', {}, i.name),
          h('p', {}, i.question),
          h('p', { class: 'meta' }, 'Where the data could come from: ', i.source),
          h('span', { class: `tag avail-${i.availability}` }, REG.availabilityLabels[i.availability]))))));
    });
    return beats;
  },

  today() {
    const st = story();
    const mine = st.indicators.map((i) => ({ ...REG.indicators.find((r) => r.id === i.id), ...i }));
    const words = { holding: 'Holding', thinning: 'Thinning', low: 'Under strain', unknown: 'Not measured' };
    const unknown = mine.filter((i) => i.status === 'unknown').length;
    const r = st.reserve;
    const pct = (r.accessibleSteps / r.nominalSteps) * 100;
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'How do things stand today?'),
        h('p', { class: 'lede' }, 'Here are the same indicators, now with a reading for each.'),
        example(),
        h('table', { class: 'readings' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Indicator'), h('th', {}, 'Reading'), h('th', {}, 'Status'))),
          h('tbody', {}, ...mine.map((i) => h('tr', {},
            h('th', { scope: 'row' }, i.name, h('span', { class: 'meta' }, i.note)),
            h('td', {}, i.value),
            h('td', {}, h('span', { class: `status ${i.status}` }, words[i.status]))))))),
      h('div', { class: 'callout' },
        h('h2', {}, '“Not measured” is not the same as “fine”'),
        h('p', {}, `${unknown} of these ${mine.length} indicators ${unknown === 1 ? 'has' : 'have'} no reading. Often the things that protect us most, such as how much stock can really be used, are the things nobody counts. A good assessment shows these gaps instead of hiding them.`)),
      h('div', {},
        h('h2', {}, 'The cushion: what is there, and what can be used'),
        h('p', {}, 'A cushion is anything that buys time when supply is cut: stock, spare room, savings. Researchers call these buffers. What matters is the part that can actually be used, by the people who need it, in time.'),
        example(),
        h('div', { class: 'cushion' },
          h('p', { class: 'cushion-name' }, r.name),
          h('div', { class: 'cushion-bar', role: 'img', 'aria-label': `On paper ${r.nominalSteps} ${r.unit}; usable ${r.accessibleSteps}.` },
            h('div', { class: 'usable', style: `width:${pct}%` })),
          h('dl', { class: 'cushion-key' },
            h('div', {}, h('dt', {}, h('span', { class: 'key paper' }), 'On paper'), h('dd', {}, `${r.nominalSteps} ${r.unit}`)),
            h('div', {}, h('dt', {}, h('span', { class: 'key usable' }), 'Usable'), h('dd', {}, `${r.accessibleSteps} ${r.unit}`)))),
        h('p', {}, h('strong', {}, 'Why the difference? '), r.whyDifferent)),
    ];
  },

  ahead() {
    const st = story();
    const s = scenario(false);
    const run = simulate(s);
    const chartBox = h('div', {});
    queueMicrotask(() => lineChart(chartBox, {
      series: [{ name: 'Cushion left', color: COLOUR.none, values: run.steps.map((x) => x.reserve / 100) }],
      stepName: st.step,
      yLabel: `Cushion left (${st.step}s of normal need)`,
      band: { from: s.shockStart, to: s.shockStart + s.duration, label: 'Disruption' },
      markers: run.reserveEmptyStep !== null ? [{ x: run.reserveEmptyStep, label: 'Runs out' }] : [],
      summary: emptySentence(run, s),
    }));
    const other = st.severity.filter((x) => x.id !== state.severity).map((x) => {
      const r2 = simulate({ ...s, lossPct: x.lossPct });
      return h('li', {}, h('strong', {}, `${x.label}: `),
        r2.reserveEmptyStep !== null ? `the cushion runs out ${at(r2.reserveEmptyStep)}.` : 'the cushion lasts through the disruption.');
    });
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'If it happens, how long does the cushion last?'),
        h('p', { class: 'lede' }, 'Now we look forward. We start the clock on the day a warning arrives.'),
        h('ol', { class: 'timeline' },
          h('li', {}, h('strong', {}, `${cap(st.step)} 0`), h('span', {}, `A warning arrives. ${st.warningText}`)),
          h('li', {}, h('strong', {}, `${cap(onStep(s.shockStart))}`), h('span', {}, `The disruption begins: ${sev().plain}.`)),
          h('li', {}, h('strong', {}, `${cap(onStep(s.shockStart + s.duration))}`), h('span', {}, `Supply returns to normal after ${dur().label}.`))),
        h('p', { class: 'meta' }, 'These are starting assumptions. You can change them in step 6.')),
      h('div', {},
        h('h2', {}, 'With no extra action'),
        example(),
        chartBox,
        h('p', { class: 'big' }, emptySentence(run, s)),
        tableToggle(['', 'Cushion left', 'Need not met'].map((x, i) => (i ? x : cap(st.step))),
          run.steps.map((x) => [x.t, (x.reserve / 100).toFixed(1), (x.unmet / 100).toFixed(2)]),
          `Cushion and unmet need are in ${st.step}s of normal need.`)),
      h('div', {},
        h('h2', {}, 'If the disruption is milder or worse'),
        h('ul', { class: 'plain-list' }, ...other),
        h('p', {}, 'A real system would also give a range for each estimate, and would check its past estimates against what actually happened.')),
    ];
  },

  knock() {
    const st = story();
    const s = scenario(false);
    const timed = cascadeTiming(simulate(s), s, st.cascade);
    const evidence = { documented: 'Seen in past events', plausible: 'Likely, less well documented', judgement: 'Expert judgement' };
    const beats = [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'What happens next, and next?'),
        h('p', { class: 'lede' }, 'Problems in a food chain rarely stay in one place. One failure sets off another. Here is the likely sequence if nobody steps in.'),
        example()),
    ];
    timed.forEach((c, i) => {
      beats.push(h('div', { class: 'knock' },
        h('p', { class: 'when' }, c.step !== null ? cap(onStep(c.step)) : 'Not reached'),
        h('div', {},
          h('h2', {}, `${i + 1}. ${c.label}`),
          h('p', {}, c.detail),
          c.step === null ? h('p', { class: 'meta' }, 'The cushion holds long enough that this does not happen in the scenario as set.') : null,
          h('span', { class: `tag ev-${c.evidence}` }, evidence[c.evidence]))));
    });
    beats.push(h('div', { class: 'callout' },
      h('h2', {}, 'How sure are we about each link?'),
      h('p', {}, 'Each link carries a label saying how strong the evidence is. In a full system, every link would point to the studies, records or expert reviews behind it, and the timing would come from data, not from a simple rule.')));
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
      h('legend', {}, 'Which response?'),
      ...st.responses.map((r) => h('label', { class: 'pick' },
        h('input', { type: 'radio', name: 'response', value: r.id, checked: r.id === state.response,
          onchange: () => { state.response = r.id; update(); } }),
        h('span', {}, h('strong', {}, r.label), h('span', {}, r.plain),
          h('span', { class: 'meta' }, `Covers up to ${r.capacityPct}% of normal need. Takes ${stepWord(r.lead)} from decision to delivery. Who would decide: ${r.authority}.`)))));

    const slider = h('input', { type: 'range', id: 'decision', min: 0, max: maxDecision, step: 1, value: state.decision,
      oninput: (e) => { state.decision = Number(e.target.value); out.textContent = decisionLabel(); update(); } });
    const out = h('output', { for: 'decision' }, decisionLabel());
    const whenPicker = h('div', { class: 'picker' },
      h('label', { for: 'decision' }, 'When do we decide?'),
      slider, out,
      h('p', { class: 'meta' }, `${cap(st.step)} 0 is the warning. The disruption starts ${at(st.warningLead)}.`));

    const shockPicker = h('div', { class: 'picker-row' },
      selectBox('How bad is it?', st.severity.map((x) => [x.id, `${x.label}: ${x.plain}`]), state.severity,
        (v) => { state.severity = v; update(); }),
      selectBox('How long does it last?', st.durations.map((x) => [String(x.steps), x.label]), String(state.duration),
        (v) => { state.duration = Number(v); go({ beat: state.beat }, { keepScroll: true }); }));

    queueMicrotask(update);

    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'Now try a response'),
        h('p', { class: 'lede' }, 'This is the “what if” part. Pick a response and decide when to use it. The same disruption is run twice: once with no extra action, once with your plan.'),
        example(),
        responsePicker, whenPicker, live),
      h('div', {},
        h('h2', {}, 'Change the disruption'),
        h('p', {}, 'A plan that works for one disruption may fail for a worse one. Try it.'),
        shockPicker),
      h('div', {},
        h('h2', {}, 'Who pays, and who benefits?'),
        h('p', {}, 'Acting early does not save one pot of money. It moves costs between groups. The group that pays to be ready is often not the group that would have suffered the loss.'),
        more),
      h('div', {},
        h('h2', {}, 'Two harder questions'),
        deeper),
    ];
  },

  prepare() {
    const st = story();
    const base = scenario(false), plan = scenario(true);
    const rBase = simulate(base), rPlan = simulate(plan);
    return [
      h('div', {},
        h('h1', { 'data-focus': '' }, 'What would make this less fragile next time?'),
        h('p', { class: 'lede' }, 'A quick response helps in the moment. Lasting change removes the weak point. Every option has a cost, and most are paid for every year but only needed in a bad one.'),
        h('ul', { class: 'cards' }, ...st.longTerm.map((o) => h('li', { class: 'card' },
          h('strong', {}, o.label), h('p', {}, o.detail),
          h('p', { class: 'meta' }, h('strong', {}, 'The catch: '), o.tradeoff))))),
      h('div', { class: 'callout brief' },
        h('h2', {}, 'Your scenario in brief'),
        example(),
        h('dl', {},
          row('The question', sentenceText()),
          row('What we protect', `${st.protectedNeed}.`),
          row('Usable cushion', `${st.reserve.accessibleSteps} ${st.reserve.unit} (${st.reserve.nominalSteps} on paper).`),
          row('With no extra action', unmetSentence(rBase)),
          row('With your plan', unmetSentence(rPlan)),
          row('Longer-term options', st.longTerm.map((o) => o.label).join('; ') + '.')),
        h('p', {}, h('button', { class: 'btn quiet', onclick: () => window.print() }, 'Print this summary'))),
      h('div', {},
        h('h2', {}, 'What you just walked through'),
        h('p', {}, 'Each step of this tour stands for one building block of a full system. In this prototype the blocks are simple and use example numbers. The plan is to replace each one with the real thing.'),
        h('table', { class: 'readings' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Step'), h('th', {}, 'Building block'))),
          h('tbody', {}, ...STEPS.map((s, i) => h('tr', {}, h('th', { scope: 'row' }, `${i + 1}. ${s.nav}`), h('td', {}, s.block))))),
        h('p', {}, h('a', { class: 'btn primary', href: 'blueprint.html' }, 'See the blueprint'),
          ' ', h('button', { class: 'btn quiet', onclick: () => go({ screen: 'q1', story: null, interest: null }) }, 'Try another scenario'))),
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
      { name: 'No extra action', color: COLOUR.none, values: running(rBase), dashed: true },
      { name: 'Your plan', color: COLOUR.plan, values: running(rPlan) },
    ],
    stepName: st.step,
    yLabel: `Need not met so far (${st.step}s of normal need)`,
    band: { from: base.shockStart, to: base.shockStart + base.duration, label: 'Disruption' },
    markers: [{ x: state.decision, label: 'You decide' }],
    summary: `Need not met, added up over time. No extra action: ${unmetSentence(rBase)} With your plan: ${unmetSentence(rPlan)}`,
  }));

  const max = Math.max(cBase.total, cPlan.total, 1);
  const bar = (label, c, cls) => h('div', { class: 'bar-row' },
    h('span', { class: 'bar-label' }, label),
    h('span', { class: 'bar-track' }, h('span', { class: `bar ${cls}`, style: `width:${(c.total / max) * 100}%` })),
    h('span', { class: 'bar-value' }, money(c.total)));

  let deadline;
  if (sweep.lastFullStep === null) {
    deadline = 'In this scenario this response does not reduce the shortfall at all, whenever it is used.';
  } else {
    deadline = `To get the most from this response, the decision is needed by ${onStep(sweep.lastFullStep)}.`;
    if (sweep.uselessFromStep !== null) deadline += ` From ${onStep(sweep.uselessFromStep)} it is too late: the response would arrive after it could help.`;
  }

  let verdict;
  if (Math.abs(saved) < 0.5) verdict = 'On these example numbers, your plan costs about the same as doing nothing extra.';
  else if (saved > 0) verdict = `On these example numbers, your plan costs ${money(saved)} less than doing nothing extra.`;
  else verdict = `On these example numbers, your plan costs ${money(-saved)} more than doing nothing extra. Acting is not always worth it.`;

  const notes = [];
  if (cheapest.decisionStep !== state.decision && cheapest.total < cPlan.total - 0.5) {
    notes.push(`The lowest total cost comes from deciding ${at(cheapest.decisionStep)} (${money(cheapest.total)}).`);
  }
  if (cheapest.decisionStep > 0 && sweep.rows[0].total > cheapest.total + 0.5) {
    notes.push('Earliest is not always cheapest. Deciding at the very first chance means paying for replacement supply while the cushion could still have covered the gap. It does leave more in reserve for the next disruption.');
  }

  return [
    chartBox,
    h('div', { class: 'compare' },
      h('div', {}, h('h3', {}, 'No extra action'), h('p', {}, unmetSentence(rBase)),
        h('p', { class: 'meta' }, `Cushion left at the end: ${fmtSteps(rBase.endReserve)}.`)),
      h('div', {}, h('h3', {}, 'Your plan'), h('p', {}, unmetSentence(rPlan)),
        h('p', { class: 'meta' }, `Cushion left at the end: ${fmtSteps(rPlan.endReserve)}.`))),
    h('p', { class: 'big' }, deadline),
    h('h3', {}, 'Total cost'),
    h('div', { class: 'bars' }, bar('No extra action', cBase, 'none'), bar('Your plan', cPlan, 'plan')),
    h('p', {}, verdict, ' ', ...notes.map((n) => h('span', {}, n, ' '))),
    h('p', { class: 'meta' },
      `Your plan: ${money(cPlan.loss)} in losses from need not met, ${money(cPlan.procurement)} for replacement supply, ${money(cPlan.readiness)} to prepare ahead.`),
    tableToggle(['Decide on', 'Need not met', 'Total cost'],
      sweep.rows.map((r) => [cap(onStep(r.decisionStep)), fmtSteps(r.unmet), money(r.total)]),
      'The same response, tried on every possible decision date.', 'Show the result for every decision date'),
  ];
}

function payers() {
  const base = scenario(false), plan = scenario(true);
  const cBase = cost(simulate(base), base, econ()), cPlan = cost(simulate(plan), plan, econ());
  const l = ledger(cBase, cPlan);
  const line = (who, v, why) => h('tr', {},
    h('th', { scope: 'row' }, who, h('span', { class: 'meta' }, why)),
    h('td', { class: v > 0.05 ? 'gain' : v < -0.05 ? 'loss' : '' },
      v > 0.05 ? `Better off by ${money(v)}` : v < -0.05 ? `Pays ${money(-v)}` : 'No change'));
  return [
    example(),
    h('table', { class: 'readings ledger' },
      h('caption', {}, 'Your plan compared with no extra action'),
      h('tbody', {},
        line('Households and food users', l.households, 'Less need goes unmet'),
        line('Buyers and industry', l.buyers, 'Pay for replacement supply'),
        line('Public purse', l.publicPurse, 'Pays to be ready ahead of time'),
        h('tr', { class: 'total' }, h('th', { scope: 'row' }, 'All together'),
          h('td', {}, l.net > 0.05 ? `Better off by ${money(l.net)}` : l.net < -0.05 ? `Worse off by ${money(-l.net)}` : 'About even')))),
    h('p', { class: 'meta' }, 'This split is an assumption about who holds stock and who pays for what. In a real assessment it would be worked out with the organisations involved.'),
  ];
}

function goDeeper(update) {
  const st = story();
  const plan = scenario(true);
  const e = econ();
  const beforeShock = state.decision < st.warningLead;
  const out = [];

  // 1. What if we are not sure it will happen?
  const box1 = h('details', { class: 'deeper' }, h('summary', {}, 'What if we are not sure the disruption will happen?'));
  if (!beforeShock) {
    box1.append(h('p', {}, `Your decision date is after the disruption has started, so there is no risk of a false alarm. Move the “When do we decide?” slider to before ${onStep(st.warningLead)} to explore this question.`));
  } else {
    const waitScenario = { ...plan, decisionStep: st.warningLead };
    const cEarly = cost(simulate(plan), plan, e);
    const cWait = cost(simulate(waitScenario), waitScenario, e);
    const result = h('div', {});
    const paint = () => {
      const x = expectedCosts(state.chance, cEarly.total, cWait.total, cEarly.readiness);
      const better = x.early < x.wait - 0.05 ? 'Preparing now is the cheaper bet.' : x.wait < x.early - 0.05 ? 'Waiting until it is confirmed is the cheaper bet.' : 'The two choices cost about the same.';
      result.replaceChildren(
        h('p', {}, `If the chance is ${Math.round(state.chance * 100)}%: preparing now costs ${money(x.early)} on average; waiting until the disruption is confirmed costs ${money(x.wait)} on average. `, h('strong', {}, better)),
        h('p', { class: 'meta' }, x.breakEven === null
          ? 'On these numbers, waiting is cheaper whatever the chance.'
          : `Preparing now becomes the cheaper bet once the chance is above about ${Math.round(x.breakEven * 100)}%. If it does not happen, the ${money(cEarly.readiness)} spent on preparing is not recovered.`));
    };
    const label = h('output', {}, `${Math.round(state.chance * 100)}%`);
    box1.append(
      h('p', {}, 'Warnings are sometimes wrong. If we prepare and nothing happens, the money spent on preparing is gone. If we wait, we lose time.'),
      h('label', { for: 'chance' }, 'Chance that the disruption really happens'),
      h('input', { type: 'range', id: 'chance', min: 5, max: 100, step: 5, value: state.chance * 100,
        oninput: (ev) => { state.chance = Number(ev.target.value) / 100; label.textContent = `${ev.target.value}%`; paint(); } }),
      label, result);
    paint();
  }
  out.push(box1);

  // 2. How costly is a shortfall?
  const box2 = h('details', { class: 'deeper' }, h('summary', {}, 'What if a shortfall costs more, or less, than we assumed?'),
    h('p', {}, 'The hardest number to pin down is what it costs when a need goes unmet. Nobody measures it directly. So the honest approach is to state the assumption and see whether the answer changes when it does.'),
    selectBox('Cost of a shortfall', [['0.5', 'Half of what we assumed'], ['1', 'As assumed'], ['2', 'Twice what we assumed']],
      String(state.lossScale), (v) => { state.lossScale = Number(v); update(); }, 'lossScale'));
  if (state.lossScale !== 1) box2.open = true;
  out.push(box2);
  return out;
}

/* ---------- small pieces ---------- */

function decisionLabel() {
  const st = story();
  const d = state.decision;
  const when = d < st.warningLead ? 'before the disruption starts' : d === st.warningLead ? 'the day it starts' : `${stepWord(d - st.warningLead)} after it starts`;
  return `${cap(onStep(d))} (${when})`;
}

function fmtSteps(units) {
  const v = units / 100;
  const shown = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
  return `${shown} ${shown === 1 ? story().step : `${story().step}s`}’ worth`;
}

function unmetSentence(run) {
  if (run.totalUnmet < 1e-6) return 'All of the need is met.';
  return `About ${fmtSteps(run.totalUnmet)} ${story().unmetPhrase}, starting ${at(run.firstUnmetStep)}.`;
}

function emptySentence(run, s) {
  if (run.reserveEmptyStep === null) return 'The cushion lasts through the whole disruption.';
  const after = run.reserveEmptyStep - s.shockStart + 1;
  return `The cushion runs out ${at(run.reserveEmptyStep)}, ${stepWord(after)} into the disruption. After that, the need is no longer fully met.`;
}

function sentenceText() {
  const st = story();
  return `What happens to ${st.foodInSentence} in ${st.place} if ${st.event} for ${dur().label}, and we respond by choosing to ${lower(resp().label)} ${at(state.decision)}?`;
}

function row(term, text) { return h('div', {}, h('dt', {}, term), h('dd', {}, text)); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function selectBox(label, options, value, onchange, id = label.replace(/\W+/g, '-').toLowerCase()) {
  return h('div', { class: 'select' },
    h('label', { for: id }, label),
    h('select', { id, onchange: (e) => onchange(e.target.value) },
      ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));
}

function tableToggle(head, rows, caption, summary = 'Show these numbers as a table') {
  return h('details', { class: 'table-toggle' },
    h('summary', {}, summary),
    h('table', { class: 'readings numbers' },
      h('caption', {}, caption),
      h('thead', {}, h('tr', {}, ...head.map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, String(c))))))));
}
