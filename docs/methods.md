# Methods

This note describes the calculation in `assets/js/model.js`. It is a teaching
model. Its job is to make the logic of cushions and timing visible, not to
produce estimates.

## Units and time

- **Time step.** One day or one week, set per scenario (`step` in
  `data/storylines.json`). Step 0 is the day (or week) a warning arrives.
- **Quantity.** Normal need is 100 units per step, so one unit is 1% of one
  step's normal need. Results are reported as "days' worth" or "weeks' worth"
  of normal need (units ÷ 100).
- **Money.** Millions of dollars. Illustrative in this prototype.
- **Space.** None. The model has no geography and no coordinate system.

## The balance

For each step *t*:

```
lost(t)      = need × loss%            during the disruption, otherwise 0
replaced(t)  = min(lost, need × response capacity%)   once the response has arrived
fromReserve  = min(lost − replaced, reserve)
unmet(t)     = lost − replaced − fromReserve
reserve(t+1) = reserve(t) − fromReserve
```

The response arrives `lead` steps after the decision. The reserve is the
*usable* cushion, not the amount on paper. It is not refilled within the
scenario.

The order (response first, then reserve) follows the worked example in the
project's review manuscript, and the tests reproduce that example exactly:
unmet need of 60, 20 and 0 units for reserve only, late sourcing and early
sourcing.

## Costs

| Item | Calculation |
|------|-------------|
| Loss from unmet need | unmet units × unit value × loss multiplier |
| Replacement supply | replaced units × unit value × (1 + premium) |
| Being ready | fixed amount, paid only if the decision comes before the disruption starts |

The premium is lower when supply is arranged before the disruption is public
(`premiumEarly`) than after (`premiumLate`).

**Who pays** (an assumption, stated on the page): households and food users
carry losses from unmet need; buyers and industry pay for replacement supply;
the public purse pays to be ready.

## Decision timing

`sweepDecisionStep()` runs the same response on every possible decision date.
From this the site reports:

- the **last date that still gives the best result** for that response;
- the **first date on which the response no longer changes anything**;
- the **date with the lowest total cost**, which is not always the earliest.

## Acting under uncertainty

If the disruption has probability *p*:

```
expected cost of preparing now = p × (cost if it happens, having prepared) + (1 − p) × readiness cost
expected cost of waiting       = p × (cost if it happens, deciding on the day it starts)
```

Preparing is the cheaper choice only above a break-even probability. With some
parameters there is no such probability, and the site says so.

## Knock-on effects

Each scenario lists five effects. Their timing is taken from the no-action
run using simple triggers: the start of the disruption, the reserve half
used, the reserve empty, and the n-th step with unmet need. Each link carries
an evidence label (seen in past events; likely but less documented; expert
judgement). These labels are editorial judgements at this stage.

## What the model leaves out

- Prices and how they respond to scarcity
- Changes in behaviour (stockpiling, switching, rationing)
- Competition between buyers for the same replacement supply
- More than one commodity, region or protected need
- Spoilage, quality, and refilling of reserves
- Uncertainty in any parameter other than the two the reader can vary

## What would be needed before real use

1. Sourced parameters for one real case, each with a citation and a date.
2. Replay of at least one past event using only information available then.
3. Comparison against a simpler rule of thumb. If the model does not do
   better, it should not be used.
4. Review of the payer split and response options with the organisations that
   would be involved.
