/** util.js — small shared helpers for the pages. */

/**
 * Build a DOM element.
 *   h('p', { class: 'note' }, 'Hello ', h('strong', {}, 'world'))
 * Attributes starting with "on" are attached as event listeners.
 * Text is always inserted as text, never as HTML.
 */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'checked' || key === 'selected' || key === 'open') node[key] = !!value;
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Fetch a JSON file that sits next to the pages. */
export async function loadJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Could not load ${path}`);
  return res.json();
}

/** "$12 million" — illustrative money, rounded so it does not look precise. */
export function money(millions) {
  const v = Math.abs(millions);
  if (v < 0.05) return '$0';
  const shown = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
  return `$${shown} million`;
}

/** plural(1, 'day') -> "1 day"; plural(3, 'day') -> "3 days" */
export function plural(n, word) {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}
