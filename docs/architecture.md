# Architecture

## Purpose

The site does two jobs:

1. **A guided stress test** that introduces food-system vulnerability
   assessment one idea at a time.
2. **A wireframe** of a full assessment system, showing where each real
   component would sit.

## Design principles

- **Start with a question, not a dashboard.** The reader chooses a topic and a
  shock. Nothing else is shown until they ask for it.
- **One idea per screen.** Each step is made of "beats" that appear one at a
  time when the reader presses Continue.
- **The scenario is a sentence.** A fill-in-the-blank sentence at the top of
  the page grows as the reader makes choices, so they can always see what is
  being tested.
- **Every number is labelled.** Observed, modelled or illustrative. In this
  prototype all values are illustrative and are tagged as such on the page.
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
                        └── assets/js/charts.js   (drawing)
```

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
| Indicator registry | 42 candidate indicators in 14 domains | Reviewed registry: definition, unit, mechanism, source, update schedule, evidence |
| Data infrastructure | Illustrative values in a JSON file | Versioned store of observations with source, release date and revisions; secure route for confidential industry data |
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
| Canada Food System Observatory | Automated ingestion of official data; screening checks; seven transmission chains |
| Global Food System Observatory | Unmonitored links reported as gaps; assumptions tied to contradicting figures; historical replays |
| Canada Food System Stress Test | Early, late and no-action comparisons; decision exercise |

## Accessibility

- Semantic headings, tables and form controls; visible keyboard focus.
- Status is never shown by colour alone: each status has a word and a shape.
- Every chart has a text summary and a table of the same numbers.
- Motion is limited to one short reveal and is disabled when the reader's
  device asks for reduced motion.
