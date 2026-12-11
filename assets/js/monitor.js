/**
 * monitor.js — live monitoring feeds.
 *
 * Two sources, tried in order:
 *   1. The Canada Food System Observatory, which collects official data
 *      (Statistics Canada, Bank of Canada, World Bank, Canadian Grain
 *      Commission, Agriculture and Agri-Food Canada, IMF PortWatch) several
 *      times a day. If the live file cannot be reached, the dated snapshot in
 *      data/monitoring-snapshot.json is used instead, and the page says so.
 *   2. Environment and Climate Change Canada's weather-alert service, queried
 *      directly when the page opens. If that fails, the observatory's last
 *      count is shown.
 *
 * Results are fetched once per page visit and cached here.
 */

import { loadJSON } from './util.js';

let cache = null;

/**
 * @returns {Promise<{config:Object, byId:Object, origin:'live'|'snapshot'|'none',
 *                    releasedAt:string|null, weather:Object|null}>}
 */
export function loadMonitoring() {
  if (!cache) cache = fetchAll();
  return cache;
}

async function fetchAll() {
  const config = await loadJSON('data/monitoring.json');
  let source = null;
  let origin = 'none';
  try {
    source = await fetchJSON(config.observatory.data, 8000);
    origin = 'live';
  } catch {
    try {
      source = await loadJSON('data/monitoring-snapshot.json');
      origin = 'snapshot';
    } catch {
      source = null;
    }
  }
  const byId = {};
  for (const ind of source?.indicators ?? []) {
    if (!config.feeds[ind.id]) continue;
    byId[ind.id] = normalise(ind);
  }
  const weather = await fetchWeather(config.weatherAlerts.url);
  return {
    config,
    byId,
    origin,
    releasedAt: source?.generated_at ?? source?.source_generated_at ?? null,
    weather,
  };
}

/** Keep only what the page displays, whichever source it came from. */
function normalise(ind) {
  const head = ind.headline ?? {};
  const screen = ind.screen ?? head.screen ?? {};
  return {
    id: ind.id,
    title: ind.title,
    frequency: ind.frequency,
    text: firstSentences(head.text, 1),
    periodLabel: head.period_label,
    unit: head.unit,
    spark: Array.isArray(head.spark) ? head.spark.filter((v) => typeof v === 'number') : [],
    value: head.value,
    warnings: head.warnings,
    screenLabel: screen.rung_label ?? null,
    flagged: !!screen.worth_a_look,
    // The observatory adds a lateness note when its source has fallen behind.
    // It sits at the end of the headline text, which the card trims to one
    // sentence, so it is carried separately and always shown.
    late: head.late_note ?? null,
    observationEnd: head.observation_end ?? null,
  };
}

/** Count weather alerts in effect, directly from Environment and Climate Change Canada. */
async function fetchWeather(url) {
  try {
    const data = await fetchJSON(url, 8000);
    const now = Date.now();
    const seen = new Set();
    let total = 0;
    let warnings = 0;
    for (const f of data.features ?? []) {
      const p = f.properties ?? {};
      const exp = Date.parse(p.expiration_datetime ?? '');
      if (!Number.isNaN(exp) && exp < now) continue;
      // Alerts of the same type issued at the same time in one province count once.
      const key = `${p.alert_name_en}|${p.province}|${p.publication_datetime}`;
      if (seen.has(key)) continue;
      seen.add(key);
      total += 1;
      if ((p.alert_type ?? '').toLowerCase() === 'warning') warnings += 1;
    }
    return { total, warnings, checkedAt: new Date() };
  } catch {
    return null;
  }
}

async function fetchJSON(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** First n sentences. A boundary is . ! or ? followed by a space and a capital letter, so "4.2 million" stays whole. */
function firstSentences(text, n) {
  if (!text) return '';
  return text.split(/(?<=[.!?])\s+(?=[A-Z])/).slice(0, n).join(' ').trim();
}
