# Food System Resilience Observatory

A guided, plain-language prototype for assessing food-system vulnerability and
testing responses to disruptions.

**Status: prototype for discussion.** Every number on the site is an example
chosen to show how the method works. None is a measurement, an estimate or a
forecast.

## Why this exists

Most food-system dashboards show many indicators at once. That works for
specialists and overwhelms everyone else. This site takes the opposite
approach. It asks the reader two questions, then builds one "what if" scenario
in seven short steps, adding one idea per screen:

| Step | Question | Building block it stands for |
|------|----------|------------------------------|
| 1. The system | How does this food reach people? | System map |
| 2. Weak points | Where is the chain fragile? | Indicator list |
| 3. Today | How do things stand now? | Data |
| 4. Looking ahead | How long does the cushion last? | Projection models |
| 5. Knock-on effects | What happens next, and next? | Interaction models |
| 6. What if | What could we do, and when? | Decision models |
| 7. Preparing | How do we become less fragile? | Long-term change |

The site is also a wireframe: each step marks the place where a real component
would go in a full system. See [docs/architecture.md](docs/architecture.md).

## Pages

- `index.html` — the guided tour
- `blueprint.html` — the full design and how it would be tested
- `indicators.html` — the working indicator list
- `about.html` — scope, limits and a glossary

## Run it on your computer

The site is plain HTML, CSS and JavaScript. There is nothing to install or build.
Because the pages read data files, they must be served by a web server rather
than opened directly from a folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

To run the automated checks on the calculations (Node.js 18 or newer):

```bash
npm test
```

## Publish it

The site is ready for GitHub Pages. In the repository settings, under
**Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.

## Repository layout

```
index.html, blueprint.html,      The four pages
indicators.html, about.html
assets/
  css/main.css                   One stylesheet for all pages
  js/model.js                    The stress-test arithmetic (no browser code)
  js/app.js                      The guided tour
  js/charts.js                   A small SVG line chart
  js/indicators.js               The indicator list page
  js/util.js                     Shared helpers
data/
  storylines.json                Scenarios: text, example values, parameters
  indicators.json                The indicator list
  README.md                      Data dictionary
docs/
  architecture.md                How the pieces fit, and what a full system adds
  methods.md                     The calculation, its assumptions and limits
  content-guide.md               Plain-language and labelling rules
  roadmap.md                     From prototype to a tested system
tests/
  model.test.mjs                 Automated checks of the calculation
```

## Changing the content

No programming is needed to change wording, example values or scenarios. Edit
the two files in `data/`. The fields are described in
[data/README.md](data/README.md). Run `npm test` afterwards; it checks that
every scenario still runs and refers only to indicators that exist.

## Scope and limits

- The calculation follows one need through one disruption. It leaves out
  prices, changes in behaviour, competition between buyers and geography.
  See [docs/methods.md](docs/methods.md).
- The indicator list is a working draft drawn from published research. Sources
  listed against indicators are candidates, not confirmed data agreements.
- Nothing here has been reviewed or endorsed by a government body.

## Citation and contact

See [CITATION.cff](CITATION.cff). Contact: Dr. Md Bodrud-Doza, Arrell Food
Institute, University of Guelph, <mbodrudd@uoguelph.ca>.

## Licence

To be decided by the project leads. Until a licence is added, all rights are
reserved.
