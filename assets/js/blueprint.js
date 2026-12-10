/** blueprint.js — draws the conceptual framework on the Blueprint page. */

import { frameworkFull } from './framework.js';
import { loadJSON } from './util.js';

const slot = document.getElementById('framework');
loadJSON('data/framework.json')
  .then((fw) => slot.replaceChildren(frameworkFull(fw, { heading: 'The framework' })))
  .catch(() => slot.replaceChildren());
