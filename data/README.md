# Data dictionary

All values in this folder are **illustrative** unless a `source` field with a
full citation says otherwise. At present none does.

## indicators.json

| Field | Meaning |
|-------|---------|
| `roles` | The seven plain questions an indicator can answer, with the technical term for each |
| `domains` | The 14 groups used to organise the list |
| `indicators[].id` | Short unique name, used by `storylines.json` |
| `indicators[].domain` | One of the `domains` ids |
| `indicators[].name` | Plain-language name shown to readers |
| `indicators[].question` | The question the indicator answers |
| `indicators[].role` | One of the `roles` ids |
| `indicators[].unit` | How it is measured |
| `indicators[].source` | A candidate source, to be confirmed |
| `indicators[].frequency` | How often the candidate source is updated |
| `indicators[].availability` | `public`, `partial` or `gap` |

## storylines.json

`interests[]` drives the first question of the tour. Each interest lists the
storylines it leads to and any planned ones that are not yet built.

Each entry in `storylines[]`:

| Field | Meaning | Unit |
|-------|---------|------|
| `id` | Short unique name | |
| `food`, `foodInSentence`, `place`, `event` | Text used in the scenario sentence | |
| `step` | Length of one time step | `day` or `week` |
| `protectedNeed` | The one need the scenario is judged against | |
| `chain[]` | Five links of the supply chain; `entry: true` marks where the disruption starts | |
| `indicators[]` | Indicators used, each with an example `value`, a `status` (`holding`, `thinning`, `low`, `unknown`) and a `note` | |
| `reserve.nominalSteps` | Cushion on paper | steps of normal need |
| `reserve.accessibleSteps` | Usable cushion; this is what the model uses | steps of normal need |
| `warningLead` | Steps between the warning and the start of the disruption | steps |
| `horizon` | Length of the simulation | steps |
| `severity[].lossPct` | Share of normal supply lost | % |
| `durations[].steps` | Length of the disruption | steps |
| `responses[].capacityPct` | Share of normal need the response can replace | % per step |
| `responses[].lead` | Time from decision to first delivery | steps |
| `responses[].authority` | Who would decide (descriptive, not agreed) | |
| `economics.valuePerStep` | Value of one step of normal need | $ million |
| `economics.lossMultiplier` | Cost of unmet need as a multiple of its normal value | ratio |
| `economics.premiumEarly`, `premiumLate` | Extra cost of replacement supply arranged before / after the disruption is public | fraction |
| `economics.readiness` | One-time cost of preparing ahead | $ million |
| `cascade[].trigger` | When a knock-on effect begins: `shockStart`, `reserveHalf`, `reserveEmpty` or `unmet:N` (the N-th step with unmet need) | |
| `cascade[].evidence` | `documented`, `plausible` or `judgement` | |
| `longTerm[]` | Longer-term options, each with its drawback | |

## Replacing an example value with a real one

Add a `source` object next to the value with the publisher, title, release
date, the date accessed and a link, and change the on-page tag for that value
from "Example" to "Observed" or "Modelled". Do not mix sourced and example
values without labelling each.
