// Automated checks for the stress-test arithmetic.
// Run with:  npm test   (needs Node.js 18 or newer; no packages to install)

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulate, cost, sweepDecisionStep, ledger, expectedCosts, cascadeTiming } from '../assets/js/model.js';

// The hand-worked example used in the project's review manuscript:
// need 100 per month, 30 lost per month for four months, 60 in reserve,
// an alternative supplier able to deliver 20 per month once activated.
const worked = {
  need: 100, horizon: 4, shockStart: 0, duration: 4, lossPct: 30, reserve: 60,
  response: { capacityPct: 20, lead: 0 }, decisionStep: null,
};

test('reserve alone: 60 units of need go unmet', () => {
  const run = simulate({ ...worked, response: null });
  assert.equal(run.totalUnmet, 60);
  assert.equal(run.endReserve, 0);
  assert.equal(run.reserveEmptyStep, 1); // empty at the end of month 2
});

test('alternative supply from month 3: 20 units unmet', () => {
  const run = simulate({ ...worked, decisionStep: 2 });
  assert.equal(run.totalUnmet, 20);
  assert.equal(run.endReserve, 0);
});

test('alternative supply from month 1: nothing unmet and 20 left in reserve', () => {
  const run = simulate({ ...worked, decisionStep: 0 });
  assert.equal(run.totalUnmet, 0);
  assert.equal(run.endReserve, 20);
});

test('quantities balance in every step', () => {
  const run = simulate({ ...worked, decisionStep: 1 });
  for (const st of run.steps) {
    assert.ok(Math.abs(st.lost - (st.replaced + st.fromReserve + st.unmet)) < 1e-9);
    assert.ok(st.reserve >= 0);
  }
});

test('acting later never reduces unmet need', () => {
  const econ = { valuePerStep: 10, lossMultiplier: 2, premiumEarly: 0.05, premiumLate: 0.25, readiness: 1 };
  const sweep = sweepDecisionStep({ ...worked, horizon: 8, shockStart: 2 }, econ);
  for (let i = 1; i < sweep.rows.length; i++) {
    assert.ok(sweep.rows[i].unmet >= sweep.rows[i - 1].unmet - 1e-9);
  }
  assert.ok(sweep.lastFullStep !== null);
  assert.ok(sweep.uselessFromStep === null || sweep.uselessFromStep > sweep.lastFullStep);
});

test('costs: early action pays a readiness cost and a lower premium', () => {
  const econ = { valuePerStep: 10, lossMultiplier: 2, premiumEarly: 0.05, premiumLate: 0.25, readiness: 1 };
  const s = { ...worked, horizon: 8, shockStart: 2 };
  const early = { ...s, decisionStep: 0 };
  const late = { ...s, decisionStep: 3 };
  const cEarly = cost(simulate(early), early, econ);
  const cLate = cost(simulate(late), late, econ);
  assert.equal(cEarly.readiness, 1);
  assert.equal(cLate.readiness, 0);
  assert.equal(cEarly.early, true);
  // 80 units replaced at 0.1 per unit plus 5%
  assert.equal(cEarly.procurement, 8.4);
  assert.equal(cEarly.loss, 0);
});

test('ledger adds up to the difference in total cost', () => {
  const econ = { valuePerStep: 10, lossMultiplier: 2, premiumEarly: 0.05, premiumLate: 0.25, readiness: 1 };
  const s = { ...worked, horizon: 8, shockStart: 2 };
  const none = { ...s, response: null };
  const plan = { ...s, decisionStep: 0 };
  const cNone = cost(simulate(none), none, econ);
  const cPlan = cost(simulate(plan), plan, econ);
  const l = ledger(cNone, cPlan);
  assert.ok(Math.abs(l.net - (cNone.total - cPlan.total)) < 1e-6);
});

test('the model can say that early action does not pay', () => {
  // A cheap loss and an expensive response: acting costs more than it saves.
  const econ = { valuePerStep: 10, lossMultiplier: 0.5, premiumEarly: 0.3, premiumLate: 0.5, readiness: 5 };
  const s = { ...worked, horizon: 8, shockStart: 2 };
  const none = { ...s, response: null };
  const plan = { ...s, decisionStep: 0 };
  assert.ok(cost(simulate(plan), plan, econ).total > cost(simulate(none), none, econ).total);
});

test('expected costs: preparing is only worth it above a break-even chance', () => {
  const e = expectedCosts(0.2, 10, 30, 5);
  assert.equal(e.early, 6);
  assert.equal(e.wait, 6);
  assert.equal(e.breakEven, 0.2);
  assert.equal(expectedCosts(0.5, 30, 10, 5).breakEven, null); // early never cheaper
});

test('cascade stages are timed from the no-action run', () => {
  const s = { ...worked, response: null };
  const stages = [
    { trigger: 'shockStart' }, { trigger: 'reserveHalf' }, { trigger: 'reserveEmpty' },
    { trigger: 'unmet:1' }, { trigger: 'unmet:9' },
  ];
  const timed = cascadeTiming(simulate(s), s, stages).map((x) => x.step);
  assert.deepEqual(timed, [0, 0, 1, 2, null]);
});

test('every storyline in data/storylines.json runs and is internally consistent', () => {
  const data = JSON.parse(readFileSync(new URL('../data/storylines.json', import.meta.url)));
  const indicators = JSON.parse(readFileSync(new URL('../data/indicators.json', import.meta.url)));
  const known = new Set(indicators.indicators.map((i) => i.id));
  assert.ok(data.storylines.length >= 3);
  for (const st of data.storylines) {
    for (const sev of st.severity) {
      for (const dur of st.durations) {
        const s = {
          need: 100, horizon: st.horizon, shockStart: st.warningLead, duration: dur.steps,
          lossPct: sev.lossPct, reserve: st.reserve.accessibleSteps * 100, response: null, decisionStep: null,
        };
        const none = simulate(s);
        assert.ok(none.totalUnmet >= 0, st.id);
        assert.ok(st.warningLead + dur.steps <= st.horizon, `${st.id}: horizon too short`);
        for (const r of st.responses) {
          const sweep = sweepDecisionStep({ ...s, response: r }, st.economics);
          assert.ok(sweep.bestUnmet <= none.totalUnmet, `${st.id}/${r.id}`);
        }
      }
    }
    for (const ind of st.indicators) assert.ok(known.has(ind.id), `${st.id}: unknown indicator ${ind.id}`);
    assert.ok(st.reserve.accessibleSteps <= st.reserve.nominalSteps, `${st.id}: accessible reserve exceeds nominal`);
  }
});

test('live monitoring configuration matches the storylines, registry and snapshot', () => {
  const mon = JSON.parse(readFileSync(new URL('../data/monitoring.json', import.meta.url)));
  const stories = JSON.parse(readFileSync(new URL('../data/storylines.json', import.meta.url)));
  const reg = JSON.parse(readFileSync(new URL('../data/indicators.json', import.meta.url)));
  const snap = JSON.parse(readFileSync(new URL('../data/monitoring-snapshot.json', import.meta.url)));
  const regIds = new Set(reg.indicators.map((i) => i.id));
  const snapIds = new Set(snap.indicators.map((i) => i.id));
  for (const st of stories.storylines) {
    const feeds = mon.scenarios[st.id];
    assert.ok(Array.isArray(feeds) && feeds.length > 0, `${st.id}: no monitoring feeds`);
    for (const f of feeds) assert.ok(mon.feeds[f], `${st.id}: unknown feed ${f}`);
  }
  for (const [id, f] of Object.entries(mon.feeds)) {
    assert.ok(regIds.has(f.indicator), `${id}: registry has no indicator ${f.indicator}`);
    assert.ok(snapIds.has(id), `${id}: missing from monitoring-snapshot.json`);
    assert.ok(f.source && f.label, `${id}: label and source are required`);
  }
  for (const i of reg.indicators) {
    const live = Object.values(mon.feeds).some((f) => f.indicator === i.id);
    assert.equal(!!i.monitored, live, `${i.id}: "monitored" flag disagrees with monitoring.json`);
  }
});

test('the framework lists every step once, in the order the page builds them', () => {
  const fw = JSON.parse(readFileSync(new URL('../data/framework.json', import.meta.url)));
  const app = readFileSync(new URL('../assets/js/app.js', import.meta.url), 'utf8');
  const ids = fw.stages.flatMap((s) => s.steps.map((st) => st.id));
  assert.deepEqual(ids, ['map', 'ind', 'data', 'monitor', 'outlook', 'cascade', 'test', 'res']);
  for (const id of ids) assert.match(app, new RegExp(`\\n  ${id}\\(\\) \\{`), `app.js has no narration for step ${id}`);
  for (const s of fw.stages) assert.ok(s.name && s.question && s.covers && s.steps.length, `stage ${s.id} is incomplete`);
});
