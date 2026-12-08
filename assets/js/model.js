/**
 * model.js — the stress-test arithmetic.
 *
 * A deliberately small stock-and-flow model. It follows ONE protected need
 * (for example "feed reaching Prairie cattle") through ONE disruption and
 * compares what happens with and without a response.
 *
 * Units and time
 *   - Time moves in whole steps. A storyline decides whether a step is a day
 *     or a week (see data/storylines.json, field "step").
 *   - Quantities are in "units". Normal need is `need` units per step
 *     (100 by default, so one unit = 1% of one step's normal need).
 *   - Money is in millions of dollars and is ILLUSTRATIVE in the prototype.
 *
 * What the model does NOT include (by design, at this stage)
 *   prices, behaviour change, competition between buyers, geography,
 *   spoilage, or more than one commodity. See docs/methods.md.
 *
 * Everything here is a pure function with no browser dependencies, so the
 * same file runs in the website and in the automated tests (tests/).
 */

/**
 * @typedef {Object} Scenario
 * @property {number} need          Normal need per step (units).
 * @property {number} horizon       Number of steps to simulate.
 * @property {number} shockStart    Step on which the disruption begins (0-based).
 * @property {number} duration      Number of steps the disruption lasts.
 * @property {number} lossPct       Share of normal supply lost during the disruption (0-100).
 * @property {number} reserve       Accessible reserve at step 0 (units).
 * @property {Response|null} response  The response being tested, or null for "no extra action".
 * @property {number|null} decisionStep  Step on which the response is approved.
 *
 * @typedef {Object} Response
 * @property {number} capacityPct   Share of normal need the response can replace per step (0-100).
 * @property {number} lead          Steps between approval and first delivery.
 */

/**
 * Run one scenario.
 * Order of use in each step: normal supply, then the response, then the reserve.
 * Whatever is still missing is "unmet need".
 *
 * @param {Scenario} s
 * @returns {{steps: Array, totalUnmet: number, totalReplaced: number,
 *            endReserve: number, reserveEmptyStep: (number|null),
 *            firstUnmetStep: (number|null)}}
 */
export function simulate(s) {
  const need = s.need ?? 100;
  const shockEnd = s.shockStart + s.duration; // first step after the disruption
  let reserve = s.reserve;
  let totalUnmet = 0;
  let totalReplaced = 0;
  let reserveEmptyStep = null;
  let firstUnmetStep = null;
  const steps = [];

  const hasResponse = s.response && s.decisionStep !== null && s.decisionStep !== undefined;
  const firstDelivery = hasResponse ? s.decisionStep + s.response.lead : Infinity;

  for (let t = 0; t < s.horizon; t++) {
    const inShock = t >= s.shockStart && t < shockEnd;
    const lost = inShock ? (need * s.lossPct) / 100 : 0;
    let gap = lost;

    // 1. The response replaces part of the gap, once it has had time to arrive.
    let replaced = 0;
    if (hasResponse && t >= firstDelivery && gap > 0) {
      replaced = Math.min(gap, (need * s.response.capacityPct) / 100);
      gap -= replaced;
    }

    // 2. The reserve covers what is left, until it runs out.
    const fromReserve = Math.min(gap, reserve);
    reserve -= fromReserve;
    gap -= fromReserve;

    // 3. Anything still missing is unmet need.
    const unmet = gap;
    if (reserve <= 1e-9 && reserveEmptyStep === null && s.reserve > 0 && inShock) reserveEmptyStep = t;
    if (unmet > 1e-9 && firstUnmetStep === null) firstUnmetStep = t;

    totalUnmet += unmet;
    totalReplaced += replaced;
    steps.push({ t, inShock, lost, replaced, fromReserve, unmet, reserve });
  }

  return {
    steps,
    totalUnmet: round(totalUnmet),
    totalReplaced: round(totalReplaced),
    endReserve: round(reserve),
    reserveEmptyStep,
    firstUnmetStep,
  };
}

/**
 * Put example dollar values on a run.
 *
 * @param {Object} run        Result of simulate().
 * @param {Scenario} s        The scenario that produced it.
 * @param {Object} econ       Cost assumptions.
 * @param {number} econ.valuePerStep   Value of one full step of normal need ($ million).
 * @param {number} econ.lossMultiplier Cost of one unmet unit, as a multiple of its normal value.
 * @param {number} econ.premiumEarly   Extra cost of replacement supply arranged BEFORE the disruption (fraction, e.g. 0.05).
 * @param {number} econ.premiumLate    Extra cost of replacement supply arranged once the disruption is public.
 * @param {number} econ.readiness      One-time cost of preparing ahead of a disruption ($ million).
 * @returns {{loss:number, procurement:number, readiness:number, total:number, early:boolean}}
 */
export function cost(run, s, econ) {
  const need = s.need ?? 100;
  const unitValue = econ.valuePerStep / need;
  const acted = !!s.response && s.decisionStep !== null && s.decisionStep !== undefined;
  const early = acted && s.decisionStep < s.shockStart;
  const premium = early ? econ.premiumEarly : econ.premiumLate;
  const loss = run.totalUnmet * unitValue * econ.lossMultiplier;
  // Replacement supply is costed at its normal value plus the premium.
  const procurement = acted ? run.totalReplaced * unitValue * (1 + premium) : 0;
  const readiness = early ? econ.readiness : 0;
  return {
    loss: round(loss),
    procurement: round(procurement),
    readiness: round(readiness),
    total: round(loss + procurement + readiness),
    early,
  };
}

/**
 * Try the same response on every possible decision step and report the result.
 * This is how the site finds the "last useful day".
 *
 * @returns {{rows: Array<{decisionStep:number, unmet:number, total:number}>,
 *            baseline: {unmet:number, total:number},
 *            bestUnmet: number,
 *            lastFullStep: number|null,   latest decision that still gives the best result
 *            uselessFromStep: number|null earliest decision that no longer changes anything
 *           }}
 */
export function sweepDecisionStep(s, econ) {
  const base = { ...s, response: null, decisionStep: null };
  const baseRun = simulate(base);
  const baseline = { unmet: baseRun.totalUnmet, total: cost(baseRun, base, econ).total };

  const rows = [];
  const lastStep = s.shockStart + s.duration; // deciding after the disruption ends cannot help
  for (let d = 0; d <= lastStep; d++) {
    const sc = { ...s, decisionStep: d };
    const run = simulate(sc);
    rows.push({ decisionStep: d, unmet: run.totalUnmet, total: cost(run, sc, econ).total });
  }
  const bestUnmet = Math.min(...rows.map((r) => r.unmet));
  const full = rows.filter((r) => r.unmet <= bestUnmet + 1e-9);
  const useless = rows.find((r) => r.unmet >= baseline.unmet - 1e-9);
  return {
    rows,
    baseline,
    bestUnmet,
    lastFullStep: bestUnmet < baseline.unmet ? full[full.length - 1].decisionStep : null,
    uselessFromStep: useless ? useless.decisionStep : null,
  };
}

/**
 * Who pays and who benefits, compared with taking no extra action.
 * The split is an ASSUMPTION, stated on the page:
 *   - households and food users carry the cost of unmet need;
 *   - buyers / industry pay for replacement supply;
 *   - the public purse pays to be ready.
 * Positive numbers are gains, negative numbers are costs ($ million).
 */
export function ledger(baselineCost, planCost) {
  const households = round(baselineCost.loss - planCost.loss);
  const buyers = round(-planCost.procurement);
  const publicPurse = round(-planCost.readiness);
  return { households, buyers, publicPurse, net: round(households + buyers + publicPurse) };
}

/**
 * Should we prepare before we are sure? A simple expected-cost comparison.
 *
 * @param {number} p             Chance (0-1) that the disruption really happens.
 * @param {number} costIfEarly   Total cost if we prepare now and it happens.
 * @param {number} costIfWait    Total cost if we wait until it is confirmed and it happens.
 * @param {number} readiness     Money spent on preparing, lost if it does not happen.
 */
export function expectedCosts(p, costIfEarly, costIfWait, readiness) {
  const early = p * costIfEarly + (1 - p) * readiness;
  const wait = p * costIfWait;
  // Chance above which preparing early is the cheaper choice (null if never).
  const denom = costIfWait - costIfEarly + readiness;
  const breakEven = denom > 0 ? readiness / denom : null;
  return { early: round(early), wait: round(wait), breakEven: breakEven === null ? null : Math.min(1, breakEven) };
}

/** Find the step on which each knock-on effect begins, from a no-action run. */
export function cascadeTiming(run, s, stages) {
  let unmetCount = 0;
  const unmetStepAt = {}; // n-th step of unmet need -> t
  for (const st of run.steps) {
    if (st.unmet > 1e-9) { unmetCount += 1; unmetStepAt[unmetCount] = st.t; }
  }
  const halfStep = run.steps.find((st) => st.inShock && st.reserve <= s.reserve / 2 + 1e-9);
  return stages.map((stage) => {
    let t = null;
    if (stage.trigger === 'shockStart') t = s.shockStart;
    else if (stage.trigger === 'reserveHalf') t = halfStep ? halfStep.t : null;
    else if (stage.trigger === 'reserveEmpty') t = run.reserveEmptyStep;
    else if (stage.trigger.startsWith('unmet:')) t = unmetStepAt[Number(stage.trigger.split(':')[1])] ?? null;
    return { ...stage, step: t };
  });
}

function round(x) {
  return Math.round(x * 1000) / 1000;
}
