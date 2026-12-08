# Data dictionary

All values in this folder are **illustrative** unless a `source` field with a
full citation says otherwise. At present none does.

## indicators.json

| Field | Meaning |
|-------|---------|
| `roles` | The seven roles an indicator can play (shocks and stressors, exposure and sensitivity, four capacities, food security outcomes), each with a label and a description |
| `domains` | The 14 domains used to organise the registry |
| `indicators[].id` | Short unique name, used by `storylines.json` |
| `indicators[].domain` | One of the `domains` ids |
| `indicators[].name` | Name shown to readers |
| `indicators[].question` | The question the indicator answers |
| `indicators[].role` | One of the `roles` ids |
| `indicators[].unit` | How it is measured |
| `indicators[].source` | A candidate source, to be confirmed |
| `indicators[].frequency` | How often the candidate source is updated |
| `indicators[].availability` | `public`, `partial` or `gap` |

## storylines.json

`interests[]` drives the first question of the stress test. Each interest lists the
storylines it leads to and any planned ones that are not yet built.

Each entry in `storylines[]`:

| Field | Meaning | Unit |
|-------|---------|------|
| `id` | Short unique name | |
| `food`, `foodInSentence`, `place`, `event` | Text used in the scenario sentence | |
| `step` | Length of one time step | `day` or `week` |
| `unmetPhrase` | Completes the shortfall sentence, e.g. "of normal grain movement" | |
| `protectedNeed` | The protected function the scenario is judged against | |
| `chain[]` | Five links of the supply chain; `entry: true` marks where the shock starts | |
| `indicators[]` | Indicators used, each with an example `value`, a `status` (`holding`, `thinning`, `low`, `unknown`) and a `note` | |
| `reserve.nominalSteps` | Reported buffer | steps of normal supply |
| `reserve.accessibleSteps` | Accessible buffer; this is what the model uses | steps of normal supply |
| `warningLead` | Steps between the warning and the start of the shock | steps |
| `horizon` | Length of the simulation | steps |
| `severity[].lossPct` | Share of normal supply lost | % |
| `durations[].steps` | Length of the shock | steps |
| `responses[].capacityPct` | Share of normal supply the response can replace | % per step |
| `responses[].lead` | Time from decision to first delivery | steps |
| `responses[].authority` | Decision authority (descriptive, not agreed) | |
| `economics.valuePerStep` | Value of one step of normal supply | $ million |
| `economics.lossMultiplier` | Loss per unit of shortfall as a multiple of its normal value | ratio |
| `economics.premiumEarly`, `premiumLate` | Extra cost of replacement supply arranged before / after the shock is public | fraction |
| `economics.readiness` | Readiness cost, paid in advance | $ million |
| `cascade[].trigger` | When a cascade stage begins: `shockStart`, `reserveHalf`, `reserveEmpty` or `unmet:N` (the N-th step with a shortfall) | |
| `cascade[].evidence` | Confidence: `documented`, `plausible` or `judgement` | |
| `longTerm[]` | Longer-term options, each with its trade-off | |

## Replacing an illustrative value with a sourced one

Add a `source` object next to the value with the publisher, title, release
date, the date accessed and a link, and change the on-page tag for that value
from "Illustrative" to "Observed" or "Modelled". Do not mix sourced and illustrative
values without labelling each.
