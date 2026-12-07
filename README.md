# Runway

A browser startup simulator for Gen Z founders. Enter your startup's numbers,
then play month by month while market events hit you. Cash runway is your
health bar.

The key mechanic is **fog of war**: any assumption you haven't backed with real
evidence becomes a wide range instead of a fixed number, so the forecast shows a
spread ("cash runs out between month 3 and month 11"). Completing real-world
quests narrows the ranges.

## Run it

```bash
npm install
npm run dev      # start the app at http://localhost:5173
npm test         # run the unit tests
npm run build    # type-check and build for production
```

## Folder structure

```
src/
  engine/            Pure TypeScript simulation. No React imports, so it can be tested and reused.
    types.ts         All data types
    rng.ts           Seeded RNG (mulberry32) + uniform / triangular sampling
    fog.ts           Evidence level -> range width (FOG_CONFIG holds all tuning numbers)
    assumptions.ts   The six assumptions, their labels, units and default values
    simulate.ts      One month step, plus applying and ticking event effects
    forecast.ts      Monte Carlo: 500 runs x 24 months -> P10/P50/P90 cash and run-out months
    events.ts        Drawing events, applying choices, impact estimate, events.json validation
    quests.ts        Applying a completed quest, quests.json validation
    rules.ts         Game over, runway (HP), kill-switch check
    game.ts          The turn loop as pure functions: newGame, advanceMonth, resolveEvent, ...
    aiEvents.ts      STUB: interface for AI-generated events (no API calls)
    *.test.ts        Vitest unit tests
  data/
    events.json      Event cards (content, not code)
    quests.json      Real-world quests
  ui/
    SetupScreen.tsx     Character sheet form
    GameScreen.tsx      Main loop: month counter, HP bar, stats, log
    ForecastPanel.tsx   Fan chart of P10/P50/P90 cash + plan + actual
    FogPanel.tsx        Assumptions with fog level, and the quests
    EventModal.tsx      Event card with response choices (+ Team decision stub)
    KillSwitchModal.tsx Pivot / Persevere prompt when your own rule fires
    GameOverScreen.tsx  Why you lost: worst events, remaining fog, plan vs actual
    format.ts           Money formatting, category icons, effect descriptions
  content.ts         Loads and validates the JSON content once
  storage.ts         localStorage save/load (wrapped in try/catch)
  App.tsx            Switches between setup, game and game-over screens
```

The UI only calls functions from `engine/game.ts` and renders the result. All
game rules live in `engine/`.

## How a game works

1. **Setup.** You enter your beliefs about six assumptions. All start at evidence
   level 0 (gut feeling). You also set a **kill switch**: from month N, if runway
   or paying customers fall below your minimums, the game pauses and asks you to
   pivot or persevere, with a reason that is logged.
2. **Hidden true world.** At game start one set of "true" values is sampled from
   the fog ranges using the seed. You never see it directly.
3. **Each month.** The true world steps forward, at most one event is drawn, you
   pick a response, and the forecast is recomputed.
4. **Forecast.** 500 possible worlds are sampled from your current fog and run for
   24 months. The band is P10 to P90 cash; the headline is the P10 to P90 month
   cash runs out.
5. **Quests.** Do something in real life, enter what you observed, and the
   assumption's evidence level goes up. Its range narrows (and centres on your
   observed number), so the forecast tightens. Self-reported for now.
6. **Game over** when cash drops below zero.

The same seed always gives the same hidden world, the same events and the same
forecast (see "Advanced" on the setup screen).

### Monthly step

```
newCustomers = visitors * conversionRate * demandMultiplier
churned      = customers * (monthlyChurn + churnDelta)
customers    = customers + newCustomers - churned
revenue      = customers * price * priceMultiplier
burn         = (fixedCosts + newCustomers * costPerNewCustomer) * costMultiplier
cash         = cash + revenue - burn
```

Then active event effects tick down by one month.

### Fog ranges

| Evidence | Meaning           | Range (higher is better) | Range (costs, churn) |
|----------|-------------------|--------------------------|----------------------|
| 0        | Gut feeling       | 10% – 150%               | 50% – 190%           |
| 1        | Talked to people  | 40% – 130%               | 70% – 160%           |
| 2        | Tested            | 70% – 115%               | 85% – 130%           |
| 3        | Paying data       | 90% – 110%               | 90% – 110%           |

Values are sampled from a triangular distribution that peaks slightly on the
pessimistic side (95% of the value, or 105% for costs and churn). For costs and
churn a *higher* value is the bad direction, so their range is mirrored to keep
the skew pessimistic. Tune everything in `FOG_CONFIG` in `src/engine/fog.ts`.

## Adding an event card

Add an object to `src/data/events.json`. No code changes are needed. The file is
validated on load (and by `npm test`), so a typo fails with a clear message.

```json
{
  "id": "unique-id",
  "title": "Short title",
  "description": "Text. {startup} and {competitor} are replaced with names from setup.",
  "category": "FiveForces-Rivalry",
  "probability": 0.07,
  "effects": { "demandMultiplier": 0.8, "durationMonths": 4 },
  "choices": [
    {
      "id": "choice-id",
      "label": "What the player does",
      "effects": { "priceMultiplier": 0.9 },
      "consequence": "One sentence shown after choosing."
    }
  ]
}
```

- **category**: one of `PESTEL-Political`, `PESTEL-Economic`, `PESTEL-Social`,
  `PESTEL-Technological`, `PESTEL-Environmental`, `PESTEL-Legal`,
  `FiveForces-Rivalry`, `FiveForces-NewEntrants`, `FiveForces-Substitutes`,
  `FiveForces-BuyerPower`, `FiveForces-SupplierPower`, `Internal`.
- **probability**: chance per month (0 to 1). Cards are checked in a random order
  each month and the first one that hits is drawn, so at most one event a month.
- **effects** (all optional): the card's `effects` always apply; the chosen
  response's `effects` apply on top.
  - `costMultiplier`: multiplies burn (1.2 = +20%)
  - `demandMultiplier`: multiplies new customers
  - `priceMultiplier`: multiplies the price charged
  - `churn`: added to the monthly churn rate (0.02 = +2 points)
  - `cash`: one-off cash change, applied immediately
  - `durationMonths`: how long the multipliers and churn last. **Leave it out for
    a permanent effect.**
- Give each card 2–3 choices that are real trade-offs.

## Adding a quest

Add an object to `src/data/quests.json`:

```json
{
  "id": "unique-id",
  "title": "What to do in real life",
  "description": "More detail.",
  "targets": [
    { "assumptionId": "conversionRate", "toLevel": 2, "prompt": "Question for the observed number" }
  ]
}
```

`assumptionId` is one of `monthlyVisitors`, `conversionRate`, `pricePerMonth`,
`monthlyChurn`, `monthlyFixedCosts`, `costPerNewCustomer`. `toLevel` is 0–3;
evidence never goes down. Rates are entered as decimals (0.05 for 5%).

## Stubs (not built yet)

- **Team mode**: the "Team decision" button in the event card is disabled. Later
  it will collect silent votes from co-founders before revealing them.
- **AI-generated events**: `src/engine/aiEvents.ts` defines an `EventGenerator`
  interface and a stub that returns no cards. No API calls.

## Notes on choices made

- `priceMultiplier` was added to effects so "raise prices" / "match their price"
  responses work.
- `step(state, params)` is deterministic; all randomness comes from sampling the
  params and drawing events, each from its own seeded stream.
- An observed value from a quest re-centres the range at any evidence level, not
  only level 3.
- The forecast samples the fog but does not draw future events; active effects do
  carry forward.
- "Events that hurt most" estimates each event's cost by simulating 6 months of
  the true world with and without it.
- The kill switch fires once. After you decide, it stays quiet for the rest of the
  game.
