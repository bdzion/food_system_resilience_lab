# Food System Resilience Observatory

**Shocks to the food system are inevitable. Crises are not.**

**Live site: [bdzion.github.io/food_system_resilience_observatory](https://bdzion.github.io/food_system_resilience_observatory/)**

A drought, a rail stoppage or a power failure need not become a food crisis.
What decides the outcome is the buffers in place (stocks, spare capacity,
alternative suppliers, household savings and support programs) and how early
decision-makers act. This site is a guided food-system stress test. It shows
where a supply chain is vulnerable, how long its buffers would last under a
shock, how impacts would cascade, and when anticipatory action would pay.

> **Research prototype for discussion.** All values on the site are
> illustrative. They show how the method works and are not measurements,
> estimates or forecasts. The site is not an official monitoring or warning
> service.

## How the site works

Most food-system dashboards present every indicator at once. This site starts
with a question instead. The reader chooses what to explore (food prices,
farm inputs, production, transport and storage, or food access) and a shock to
test. The stress test then builds one step at a time, and a single sentence at
the top of the page records the scenario as it grows.

| Step | Question | Component of a full system |
|------|----------|----------------------------|
| 1. System map | How does this food reach people, and where does the shock enter? | Supply-chain map |
| 2. Vulnerability indicators | Where is the chain vulnerable? | Indicator registry |
| 3. Current conditions | What do the indicators show, and where are the data gaps? | Data infrastructure |
| 4. Buffer outlook | How long would the accessible buffer last? | Predictive models |
| 5. Cascading impacts | How would a failure at one link spread to the next? | System interaction models |
| 6. Stress test | Which response works, when must we decide, and who pays? | Decision-support models |
| 7. Building resilience | How can the vulnerability itself be reduced? | Resilience investment appraisal |

In the stress test, the reader picks a response and a decision date. The same
shock is run with and without the response. The site reports the shortfall,
the decision window, the total cost, and how costs and benefits fall on
households, industry and the public sector. It also tests the result against
uncertainty: what if the shock may not happen, and what if a shortfall costs
more or less than assumed? The result can show that waiting is the better
choice.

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

- **[Blueprint](https://bdzion.github.io/food_system_resilience_observatory/blueprint.html)**:
  the full design, how it builds on earlier prototypes, and how it would be
  validated.
- **[Indicator registry](https://bdzion.github.io/food_system_resilience_observatory/indicators.html)**:
  42 candidate indicators in 14 domains, grouped by role (shocks and stressors,
  exposure and sensitivity, absorptive, adaptive, anticipatory and
  transformative capacity, and food security outcomes), with candidate sources
  and data gaps.
- **[About](https://bdzion.github.io/food_system_resilience_observatory/about.html)**:
  scope, limits and key terms.

## Related prototypes

The observatory is designed to connect earlier work from the same team:

- [Granary Risk Assessment Dashboard](https://feeding9billion-cmyk.github.io/Granary_Risk_Dashboard/): vulnerability register and cascade scenarios
- [Canada Food System Observatory](https://bdzion.github.io/canada-food-system-observatory/): automated official data and transmission chains
- [Global Food System Observatory](https://bdzion.github.io/global-food-system-observatory/): global wheat trade, assumption checks and historical replays
- [Canada Food System Stress Test](https://bdzion.github.io/canada-food-stress-test/): early versus delayed action and a decision exercise

## Repository layout

```
index.html                 The guided stress test
blueprint.html             The full design
indicators.html            The indicator registry
about.html                 Scope, limits and key terms
assets/
  css/main.css             Shared stylesheet
  js/model.js              Stress-test calculations (no browser code)
  js/app.js                The guided stress test
  js/charts.js             SVG line chart
  js/indicators.js         Indicator registry page
  js/util.js               Shared helpers
data/
  storylines.json          Scenarios: text, illustrative values, parameters
  indicators.json          Indicator registry
  README.md                Data dictionary
docs/
  architecture.md          Design principles and the path to a full system
  methods.md               The calculation, its assumptions and limits
  writing-guide.md         Terms and labelling rules for site content
  roadmap.md               From prototype to a tested system
tests/
  model.test.mjs           Automated checks of the calculations
.github/workflows/
  pages.yml                Tests, then publishes the site to GitHub Pages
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

## Limits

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
