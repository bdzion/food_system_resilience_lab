/**
 * framework.js — the conceptual framework, drawn in two forms.
 *
 *   frameworkFull()  The overview shown before the stress test begins and on
 *                    the Blueprint page: shocks at the top, five stages, the
 *                    goal at the bottom, and a learning loop at the side.
 *   frameworkStrip() A compact "you are here" strip shown on the board while
 *                    the dashboard is built.
 *
 * Content comes from data/framework.json. Built as HTML lists rather than an
 * image, so it reflows on small screens and reads in order with a screen reader.
 */

import { h } from './util.js';

/** Flatten the stages into the ordered list of steps, each with its stage index. */
export function stepsOf(fw) {
  return fw.stages.flatMap((s, si) => s.steps.map((st) => ({ ...st, stage: si })));
}

/**
 * @param {Object} fw                 Parsed data/framework.json
 * @param {Object} [opt]
 * @param {boolean} [opt.startHere]   Mark the first stage as the starting point
 * @param {string}  [opt.heading]     Override the heading
 * @param {boolean} [opt.animate]     Bring the stages in one after another (first view only)
 */
export function frameworkFull(fw, opt = {}) {
  let n = 0;
  return h('figure', { class: `framework${opt.animate ? ' animate' : ''}`, 'aria-labelledby': 'fw-title' },
    h('h2', { id: 'fw-title', class: 'fw-title' }, opt.heading ?? fw.title),
    h('p', { class: 'fw-band fw-pressures' }, h('strong', {}, `${fw.pressures.label}: `), fw.pressures.text),
    h('div', { class: 'fw-body' },
      h('ol', { class: 'fw-stages' }, ...fw.stages.map((s, i) => h('li', {
        class: `fw-stage${opt.startHere && i === 0 ? ' start' : ''}`, style: `--i:${i}`,
      },
      h('span', { class: 'fw-num', 'aria-hidden': 'true' }, String(i + 1)),
      h('div', { class: 'fw-text' },
        h('h3', {}, s.name, opt.startHere && i === 0 ? h('span', { class: 'fw-start' }, 'Start here') : null),
        h('p', { class: 'fw-q' }, s.question),
        h('p', { class: 'fw-covers' }, s.covers)),
      h('ol', { class: 'fw-steps', start: n + 1, 'aria-label': `Steps in ${s.name}` },
        ...s.steps.map((st) => { n += 1; return h('li', {}, h('span', { class: 'fw-step-n' }, `Step ${n}`), st.name); }))))),
      h('p', { class: 'fw-loop', title: fw.loopDetail }, h('span', {}, fw.loop))),
    h('p', { class: 'fw-band fw-goal' }, h('strong', {}, `${fw.goal.label}: `), fw.goal.text));
}

/**
 * @param {Object} fw
 * @param {number} currentStep    Index of the step shown in the narration
 * @param {number} furthestStep   Furthest step reached
 * @param {boolean} complete      True in the full-dashboard view
 * @param {(stepIndex:number)=>void} onPick  Called with the first step of a reached stage
 */
export function frameworkStrip(fw, currentStep, furthestStep, complete, onPick) {
  const steps = stepsOf(fw);
  const currentStage = complete ? -1 : steps[currentStep].stage;
  const furthestStage = complete ? fw.stages.length : steps[furthestStep].stage;
  let first = 0;
  return h('nav', { class: 'fw-strip', 'aria-label': 'Stages of the stress test' },
    h('ol', {}, ...fw.stages.map((s, i) => {
      const firstStep = first;
      first += s.steps.length;
      const cls = i === currentStage ? 'current' : i <= furthestStage ? 'done' : 'todo';
      const label = [h('span', { class: 'fw-num', 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, s.name)];
      return h('li', { class: cls },
        cls === 'done' && onPick
          ? h('button', { onclick: () => onPick(firstStep), 'aria-label': `Stage ${i + 1}: ${s.name}` }, ...label)
          : h('span', { class: 'fw-cell', ...(cls === 'current' ? { 'aria-current': 'step' } : {}), 'aria-label': `Stage ${i + 1}: ${s.name}` }, ...label));
    })));
}
