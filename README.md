# Food System Resilience Lab

**Shocks to the food system are inevitable. Crises are not.**

**Live site: [bdzion.github.io/food_system_resilience_lab](https://bdzion.github.io/food_system_resilience_lab/)**

A drought, a rail stoppage or a power failure need not become a food crisis.
What decides the outcome is the buffers in place (stocks, spare capacity,
alternative suppliers, household savings and support programs) and how early
decision-makers act. This site is a food-system stress test that builds its
own dashboard, one panel at a time, so the reader follows the reasoning
instead of facing a wall of charts.

> **Research prototype for discussion.** Values on the site are illustrative
> and show how the method works, except in the Live monitoring panel, which
> shows observed data from official sources. Nothing on the site is a
> forecast, and it is not an official monitoring or warning service.

## How the site works

A good speaker starts with an almost empty slide and adds one element at a
time. The site works the same way. The page has two parts: a narration column
that asks questions and explains, and a dashboard board.

**The framework comes first.** Before any data, the board shows the path the
stress test follows: shocks and stressors at the top, five stages, and the goal
of resilient and equitable food systems at the bottom, with a loop for
learning after every event.

| Stage | Question | Steps |
|-------|----------|-------|
| 1. Understand vulnerability | Where is the food system vulnerable, and why? | System map; Vulnerability indicators |
| 2. Monitor buffers | What do the data show, right now? | Data assembly; Live monitoring |
| 3. Anticipate | Where are things heading, and what fails next? | Buffer outlook; Cascading impacts |
| 4. Stress-test and decide | Which response works, and when must we act? | Stress test |
| 5. Transform | How do we reduce the vulnerability itself? | Building resilience |

Once the build starts, the framework shrinks to a strip at the top of the
board that shows which stage the reader is in.

**Four questions set the scenario.** What to explore (food prices, farm
inputs, production, transport and storage, or food access), which shock to
test, how severe it is, and how long it lasts. A sentence at the top of the
board fills in as the reader answers.

**Eight steps then build the dashboard**, stage by stage. Each click adds one panel, or one piece of a
panel, and the narration explains what has just appeared. Earlier panels step
back so the eye goes to the new one.

| Step | Question | What appears on the board | Component of a full system |
|------|----------|---------------------------|----------------------------|
| 1. System map | How does this food reach people? | The supply chain, where the shock enters, and the function to protect | Supply-chain map |
| 2. Vulnerability indicators | Where is the chain vulnerable? | Indicators grouped by role: shocks, exposure, absorptive, adaptive and anticipatory capacity | Indicator registry |
| 3. Data assembly | What data can evaluate them? | Candidate source, data availability, readings and status; then an Accessible buffer panel (reported against accessible) | Data infrastructure |
| 4. Live monitoring | What do official data show now? | Four observed feeds from official sources, each compared with past years; then how much of the scenario they cover | Automated monitoring |
| 5. Buffer outlook | How long would the buffer last? | A projection of the accessible buffer, with severity and duration the reader can change | Predictive models |
| 6. Cascading impacts | How would failure spread? | Five stages, with timing and confidence labels | System interaction models |
| 7. Stress test | Which response works, and when? | Response, decision date, shortfall, decision window, costs, who pays, uncertainty | Decision-support models |
| 8. Building resilience | How can the vulnerability be reduced? | Longer-term options and their trade-offs; then a one-page summary for decision-makers | Resilience investment appraisal |

Every click adds something visible to the current step's own panel, and every
panel is complete when it first appears. Changing the severity or duration in
the Buffer outlook, or the response and decision date in the Stress test,
updates the whole board. A reader can skip to the full dashboard at any point.

At the end the reader sees the whole dashboard they assembled, with every
panel labelled by the component it stands for. It prints in landscape, with
its colours, in about six pages: question and indicators; buffers and live
monitoring; outlook and cascades; stress test; resilience and summary.

### Live monitoring

The Live monitoring panel reads observed data from the
[Canada Food System Observatory](https://bdzion.github.io/canada-food-system-observatory/),
which collects official series several times a day from Statistics Canada,
the Bank of Canada, the World Bank, the Canadian Grain Commission,
Agriculture and Agri-Food Canada and the International Monetary Fund.
Weather alerts are checked directly with Environment and Climate Change
Canada when the page opens. If the live feed cannot be reached, the panel
shows a dated fallback copy and says so. Each scenario shows four feeds; the
mapping is in [`data/monitoring.json`](data/monitoring.json).

### Scenarios

| Scenario | Commodity | Time step |
|----------|-----------|-----------|
| A rail stoppage halts Prairie grain | Grain | Days |
| Fertilizer imports are cut before seeding | Field crops | Weeks |
| A long power outage hits cold storage | Fresh and chilled food | Days |
| A severe drought cuts feed for cattle | Beef cattle | Weeks |

Further scenarios (avian influenza, port closure, border delays, world wheat
prices) are listed on the site as planned.

### Other pages

- **[Blueprint](https://bdzion.github.io/food_system_resilience_lab/blueprint.html)**:
  the full design, how it builds on earlier prototypes, and how it would be
  validated.
- **[Indicator registry](https://bdzion.github.io/food_system_resilience_lab/indicators.html)**:
  44 candidate indicators in 14 domains, 12 of them already monitored automatically, grouped by role (shocks and stressors,
  exposure and sensitivity, absorptive, adaptive, anticipatory and
  transformative capacity, and food security outcomes), with candidate sources
  and data gaps.
- **[About](https://bdzion.github.io/food_system_resilience_lab/about.html)**:
  scope, limits and key terms.

## Related prototypes

The lab is designed to connect earlier work from the same team:

- [Granary Risk Assessment Dashboard](https://feeding9billion-cmyk.github.io/Granary_Risk_Dashboard/): vulnerability register and cascade scenarios
- [Canada Food System Observatory](https://bdzion.github.io/canada-food-system-observatory/): automated official data and transmission chains; supplies the Live monitoring panel
- [Global Food System Observatory](https://bdzion.github.io/global-food-system-observatory/): global wheat trade, assumption checks and historical replays
- [Canada Food System Stress Test](https://bdzion.github.io/canada-food-stress-test/): early versus delayed action and a decision exercise

## Repository layout

```
index.html                 The stress-test dashboard
blueprint.html             The full design
indicators.html            The indicator registry
about.html                 Scope, limits and key terms
assets/
  css/main.css             Shared stylesheet
  js/model.js              Stress-test calculations (no browser code)
  js/app.js                The stress-test dashboard: questions, narration, panels
  js/framework.js          The framework overview and progress strip
  js/blueprint.js          Draws the framework on the Blueprint page
  js/monitor.js            Live monitoring feeds, with a dated fallback
  js/charts.js             SVG line chart and trend lines
  js/indicators.js         Indicator registry page
  js/util.js               Shared helpers
data/
  storylines.json          Scenarios: text, illustrative values, parameters
  indicators.json          Indicator registry
  framework.json           The five-stage framework and the steps in each stage
  monitoring.json          Live feeds and which scenario shows which
  monitoring-snapshot.json Fallback copy of the live readings
  README.md                Data dictionary
docs/
  architecture.md          Design principles and the path to a full system
  methods.md               The calculation, its assumptions and limits
  writing-guide.md         Terms and labelling rules for site content
  roadmap.md               From prototype to a tested system
scripts/
  snapshot_monitoring.py   Refreshes the fallback copy of the live readings
tests/
  model.test.mjs           Automated checks of the calculations and data files
.github/workflows/
  pages.yml                Tests, refreshes the fallback, publishes to GitHub Pages
```

## Running it locally

The site is static HTML, CSS and JavaScript, with no build step and no external
dependencies. It must be served by a web server because the pages read the
data files:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

To run the automated checks (Node.js 18 or newer):

```bash
npm test
```

## Updating the content

Scenario text, illustrative values and the indicator registry are in `data/`.
They can be changed without touching the code. The fields are described in
[data/README.md](data/README.md). Run `npm test` after any change; it confirms
that every scenario runs and refers only to indicators in the registry.

Every push to `main` runs the tests and, if they pass, republishes the site.
The site is also republished once a day to refresh the fallback copy of the
live readings.

## Limits

- Live monitoring shows observed values. Everything else on the site is
  illustrative and labelled as such.
- Each scenario follows one protected function through one shock. The model
  leaves out prices, behavioural change, competition between buyers and
  geography. See [docs/methods.md](docs/methods.md).
- The indicator registry is a working draft drawn from published research.
  Candidate sources are not confirmed data agreements.
- Nothing on the site has been reviewed or endorsed by a government body.

## Citation and contact

See [CITATION.cff](CITATION.cff). Contact: Dr. Md Bodrud-Doza, Arrell Food
Institute, University of Guelph, <mbodrudd@uoguelph.ca>.

## Licence

To be decided by the project leads. Until a licence is added, all rights are
reserved.
