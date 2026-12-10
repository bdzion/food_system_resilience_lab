# Changelog

## 0.4.1 — 2026-12-10

- Every click now changes something visible in the current step's own panel:
  - the buffer is split into an Accessible buffer panel (step 3) and a
    Buffer outlook panel (step 5), so neither appears half-finished
  - Live monitoring adds a coverage summary on its second click
  - Building resilience ends with a Summary for decision-makers panel
- Buffer outlook: severity and duration can be changed in the panel, and the
  whole board follows
- New elements are scrolled into view clear of the sticky question bar
- "Skip to the full dashboard" link at every step
- Printing: landscape pages, colours kept, controls left out, panels kept
  whole, stress test starts on its own page

## 0.4.0 — 2026-12-10

- The stress test now opens on the conceptual framework instead of an empty
  board: shocks and stressors, five stages (understand vulnerability, monitor
  buffers, anticipate, stress-test and decide, transform), the goal, and a
  learning loop
- During the build the framework becomes a progress strip on the board, and
  the narration names the current stage
- The Blueprint page shows the same framework, replacing the separate cycle
  diagram
- The empty scenario sentence is hidden on the opening screen

## 0.3.1 — 2026-12-10

- Renamed the project Food System Resilience Lab, to match the repository
  (`bdzion/food_system_resilience_lab`); the site now lives at
  https://bdzion.github.io/food_system_resilience_lab/

## 0.3.0 — 2026-12-08

- Redesigned the stress test as a dashboard that builds itself: a narration
  column beside an empty board, four questions to set the scenario, then
  eight steps that place panels one at a time, ending on the full dashboard
- Added a Data assembly step and a Live monitoring step, so the build follows
  the order of a full assessment: indicators, data, monitoring, projection,
  cascades, stress test, resilience
- Live monitoring reads observed data from the Canada Food System Observatory
  and weather alerts from Environment and Climate Change Canada, with a dated
  fallback copy refreshed daily
- Each panel names the component of a full system it stands for
- Indicator registry: two indicators added; monitored indicators marked
- On narrow screens the explanation travels with the Continue button

## 0.2.0 — 2026-12-08

- Revised all site text to use established food-system resilience terms
  (shock, buffer, accessible buffer, chokepoint, absorptive, adaptive,
  anticipatory and transformative capacity, cascading impacts, decision
  window, shortfall), each defined on first use and in a glossary
- Renamed the seven steps: System map, Vulnerability indicators, Current
  conditions, Buffer outlook, Cascading impacts, Stress test, Building
  resilience
- Linked the related prototypes from the Blueprint page and README
- Added automatic publishing to GitHub Pages
- Replaced the content guide with a writing guide

## 0.1.0 — 2026-12-08

First prototype.

- Guided tour: two questions, seven steps, four scenarios (rail stoppage,
  fertilizer shortage, power outage at cold storage, drought and cattle feed)
- Working list of 42 indicators in 14 groups
- Teaching model for buffer drawdown, response timing, costs and cost allocation
- Blueprint, indicator and about pages
- Automated checks of the calculation
