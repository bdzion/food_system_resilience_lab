# Methods

This note describes the calculation in `assets/js/model.js`. It is a teaching
model. Its job is to make the logic of buffers and decision timing visible,
not to produce estimates.

## Live monitoring

The Live monitoring panel does not use the model. It shows observed readings
as published by the Canada Food System Observatory, which collects them from
official sources and compares each with the same period in up to five past
years. The panel shows the observatory's own sentence for each reading, its
screening result and a trend line of recent values. Weather alerts are counted
directly from Environment and Climate Change Canada when the page opens:
alerts that have expired are excluded, and alerts of the same type issued at
the same time in one province count once.

If the live file cannot be reached within eight seconds, the panel uses
`data/monitoring-snapshot.json` and says that it is showing the last saved
readings, with their release date.

## Units and time

- **Time step.** One day or one week, set per scenario (`step` in
  `data/storylines.json`). Step 0 is the day (or week) the first warning
  arrives.
- **Quantity.** Normal supply is 100 units per step, so one unit is 1% of one
  step's normal supply. Results are reported as "days' worth" or "weeks'
  worth" of normal supply (units ÷ 100).
- **Money.** Millions of dollars. Illustrative in this prototype.
- **Space.** None. The model has no geography and no coordinate system.

## The supply balance

For each step *t*:

```
lost(t)      = supply × loss%             during the shock, otherwise 0
replaced(t)  = min(lost, supply × response capacity%)   once the response has arrived
fromBuffer   = min(lost − replaced, buffer)
shortfall(t) = lost − replaced − fromBuffer
buffer(t+1)  = buffer(t) − fromBuffer
```

The response arrives `lead` steps after the decision. The buffer is the
*accessible* buffer, not the reported total. It is not replenished within the
scenario.

The order (response first, then buffer) follows the worked example in the
project's review manuscript. The tests reproduce that example exactly:
shortfalls of 60, 20 and 0 units for buffer only, late sourcing and early
sourcing.

## Costs

| Item | Calculation |
|------|-------------|
| Shortfall loss | shortfall units × unit value × loss multiplier |
| Replacement supply | replaced units × unit value × (1 + premium) |
| Readiness cost | fixed amount, paid only if the decision comes before the shock begins |

The premium is lower when supply is arranged before the shock is public
(`premiumEarly`) than after (`premiumLate`).

**Cost allocation** (an assumption, stated on the page): households and food
users bear shortfall losses; buyers and industry pay for replacement supply;
the public sector pays readiness costs.

## Decision window

`sweepDecisionStep()` runs the same response at every possible decision date.
From this the site reports:

- the **close of the full-benefit window**: the last date that still gives the
  smallest shortfall;
- the **close of the decision window**: the first date on which the response
  no longer reduces the shortfall;
- the **lowest-cost decision date**, which is not always the earliest.

## Anticipatory action under uncertainty

If the shock occurs with probability *p*:

```
expected cost of acting now = p × (cost if it occurs, having acted) + (1 − p) × readiness cost
expected cost of waiting    = p × (cost if it occurs, deciding when it begins)
```

Acting now is the lower-cost choice only above a break-even probability. With
some parameters there is no such probability, and the site says so.

## Cascading impacts

Each scenario lists five stages. Their timing is taken from the no-action run
using simple triggers: the start of the shock, the buffer half drawn down, the
buffer exhausted, and the n-th step with a shortfall. Each stage carries a
confidence label (documented in past events; plausible, limited evidence;
analytical judgement). These labels are editorial judgements at this stage.

## What the model leaves out

- Prices and how they respond to scarcity
- Behavioural change (stockpiling, substitution, rationing)
- Competition between buyers for the same replacement supply
- More than one commodity, region or protected function
- Compound shocks (two or more shocks at once)
- Spoilage, quality, and replenishment of buffers
- Uncertainty in any parameter other than the two the reader can vary

## What would be needed before real use

1. Sourced parameters for one real case, each with a citation and a date.
2. Replay of at least one past event using only information available then.
3. Comparison against a simpler rule of thumb. If the model does not do
   better, it should not be used.
4. Review of the cost allocation and response options with the organisations
   that would be involved.
