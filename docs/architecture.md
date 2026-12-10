# Architecture

## Purpose

The site does two jobs:

1. **A guided stress test** that introduces food-system vulnerability
   assessment one idea at a time.
2. **A wireframe** of a full assessment system, showing where each real
   component would sit.

## Design principles

- **Show the map before the journey.** The board opens on the conceptual
  framework (`data/framework.json`): five stages between shocks and the goal,
  each with the question it answers and the steps it contains. Showing the
  structure first gives readers a frame to hang each new panel on (an
  "advance organizer"; Ausubel, 1960, https://doi.org/10.1037/h0046669). The
  framework is kept to five stages so it does not become the busy slide it
  replaces.
- **Then build, one panel at a time.** Four answers set the scenario; eight
  steps place panels on the board. The framework shrinks to a strip at the
  top of the board that marks the current stage.
- **A speaker and a slide.** A narration column explains each addition as it
  appears. Earlier panels step back so the eye goes to the new element. On
  narrow screens the explanation travels with the Continue button.
- **One idea per click.** Each step is made of "beats". A beat adds one panel
  or one piece of a panel, and is highlighted briefly when it arrives.
- **The scenario is a sentence.** A fill-in-the-blank sentence at the top of
  the board grows as the reader makes choices, so they can always see what is
  being tested.
- **The end state is a dashboard.** After the last step the reader sees every
  panel at once, labelled with the component of a full system it stands for.
- **Every number is labelled.** Observed, modelled or illustrative. In this
  prototype the Live monitoring panel is observed and every other value is
  illustrative and are tagged as such on the page.
- **Gaps are shown.** A missing reading is displayed as "No data", never
  as zero or as safe.
- **No score.** The site does not combine indicators into a single index.
- **The answer can be "wait".** The calculation can show that a response
  costs more than it saves, or that waiting is the better choice.

## How the code is organised

```
data/*.json  ──►  assets/js/app.js  ──►  the page
                        │
                        ├── assets/js/model.js    (calculation, pure functions)
                        ├── assets/js/framework.js (framework overview and strip)
                        ├── assets/js/monitor.js  (live feeds, dated fallback)
                        └── assets/js/charts.js   (drawing)

Canada Food System Observatory ──► data/indicators.json (live, read in the browser)
Environment and Climate Change Canada ──► weather alerts (live, read in the browser)
scripts/snapshot_monitoring.py ──► data/monitoring-snapshot.json (fallback, refreshed daily)
```

Each panel has a fill function that draws it for the current scenario and
build position. A reveal rule, `reached(step, beat)`, decides which parts of
each panel are visible, so the same code draws both the step-by-step build
and the finished dashboard.

- **Content is data.** All scenario text and parameters are in
  `data/storylines.json`; the indicator list is in `data/indicators.json`.
- **The calculation is separate from the display.** `model.js` has no browser
  code, so the same file is used by the site and by the tests.
- **No dependencies.** No frameworks, packages, fonts or scripts are loaded
  from other websites. The site works on restricted networks and offline.

## From prototype to full system

| Module | Prototype (now) | Full system (to build) |
|--------|-----------------|------------------------|
| Supply-chain map | Five-link chain per scenario, hand-written | Supply-chain maps with volumes, locations and actors |
| Indicator registry | 44 candidate indicators in 14 domains | Reviewed registry: definition, unit, mechanism, source, update schedule, evidence |
| Data infrastructure | Candidate source per indicator; illustrative readings in a JSON file | Versioned store of observations with source, release date and revisions; secure route for confidential industry data |
| Automated monitoring | 13 observed feeds via the Canada Food System Observatory, plus live weather alerts | Feeds for every measurable indicator, with alerts when a reading leaves its usual range |
| Predictive models | Linear drawdown of one buffer | Indicator-specific nowcasts and forecasts, evaluated against simple baselines on held-out periods |
| System interaction models | Fixed sequence with rule-based timing | Evidence-based network of dependencies; flow, system-dynamics or agent-based models where justified |
| Decision-support models | One response, one decision date, illustrative costs, three-way cost allocation | Registered scenarios, multiple responses, sourced costs, payer ledger agreed with the organisations involved, decision exercises |
| Resilience investment appraisal | Three options per scenario with trade-offs | Costed investment options compared across scenarios, including compound shocks |

The interface between modules is deliberately narrow. A storyline supplies
parameters to `simulate()`; a better projection or interaction model can
replace the simple one without changing the guided stress test.

## Relation to earlier prototypes

| Prototype | Contribution to this design |
|-----------|-----------------------------|
| Granary Risk Assessment Dashboard | Vulnerability register by system node; acute shock stress tests; cascade scenarios |
| Canada Food System Observatory | Automated ingestion of official data; screening checks; seven transmission chains. Supplies the Live monitoring panel. |
| Global Food System Observatory | Unmonitored links reported as gaps; assumptions tied to contradicting figures; historical replays |
| Canada Food System Stress Test | Early, late and no-action comparisons; decision exercise |

## Accessibility

- Semantic headings, tables and form controls; visible keyboard focus.
- Status is never shown by colour alone: each status has a word and a shape.
- Every chart has a text summary and a table of the same numbers.
- Motion is limited to one short reveal and is disabled when the reader's
  device asks for reduced motion.
