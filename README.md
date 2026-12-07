# BizUp: daily startup decisions

A free daily browser game about startup decisions, built like WonderHop: four short games a day, seven questions each, the same questions for everyone. Tap one of four answers before the timer runs out. Good answers make you **rise**.

No account, no backend. An optional nickname is saved in your browser.

## How to play

| Game | Timer | The question | Best answer | You move along |
|---|---|---|---|---|
| ▲ **Rise** | 30 s | A founder situation | The move experienced founders rate highest | Garage → MVP → … → Unicorn |
| ▼ **Dig** | 40 s | A symptom | The deepest true cause | Symptom → Surface → … → Bedrock |
| ◀ **Origins** | 30 s | "Which came first?" | The oldest | Today → 2010s → … → 1800s |
| ▶ **Next** | 30 s | "Which is most recent?" | The newest | Today → 2027 → … → 2035 |

- Tap an answer or press **1–4**. The first answer is final. Then every answer shows its points (or year) and why. **Enter** or **Next** goes on.
- **Points:** up to 100 per answer, 700 per game, 2,800 per day. Rise and Dig give partial credit to good-but-not-best answers. Origins and Next give 100 / 60 / 30 / 0 by how close the year is. Running out of time scores 0.
- **Tiers:** 🟨 Perfect (100) · 🟩 Excellent (80–99) · 🟦 Great (60–79) · ⬜ OK (30–59) · ⬛ Weak (0–29).
- Each game can be played once a day. Leaving in the middle of a question counts as a timeout when you come back.
- New questions at midnight, `Europe/Vilnius` time (`DAY_TIMEZONE` in `src/engine/daily.ts`).
- After a game, **Share** copies a result like:

  ```
  BizUp ▲ Rise 2026-12-07
  540/700
  🟨🟩🟦🟩⬛🟨🟩
  ```

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest, engine tests
npm run build    # type-check and production build
```

## Folder structure

```
src/
  engine/              Pure TypeScript, no React
    types.ts           Question, Option, GameId, Attempt, DayProgress, Tier
    games.ts           The four games: icon, timer, scoring rule, track stages
    rng.ts             Seeded mulberry32 random numbers
    daily.ts           todayKey(), pickDailySet(): the day's 4 × 7 questions with seeded button order
    score.ts           pointsFor(), yearRankPoints(), tierFor()
    progress.ts        Start / answer / time out / resume a game, totals, share text
    validate.ts        Checks questions.json on load
    *.test.ts
  data/
    questions.json     The question bank
  storage.ts           Daily progress and nickname in localStorage (key bizup.daily.v1)
  content.ts           Loads and validates the bank once
  leaderboard.ts       Leaderboard interface and a do-nothing stub
  ui/
    HomeScreen.tsx     Today's four games, countdown, day total, nickname
    HowToPlay.tsx
    GameScreen.tsx     Timer, four buttons, reveal, track
    Track.tsx          The rise track (vertical on desktop, a bar on phones)
    ResultsScreen.tsx  Score, tier squares, share, full review with sources
  App.tsx              Screen switch, no router
```

## Add questions

Add objects to `src/data/questions.json`. Every question has exactly four options.

Rise and Dig: each option has a `score` from 0 to 100, and exactly one option scores 100. Give the others partial credit. Write the wrong answers as tempting mistakes real founders make, and keep all four about the same length.

```json
{
  "id": "rise-churn-week-one",
  "game": "rise",
  "prompt": "Your first 50 users stop opening the app after one week. What do you do first?",
  "source": { "name": "Y Combinator: How to talk to users", "url": "https://www.ycombinator.com/library/6g-how-to-talk-to-users" },
  "options": [
    { "id": "interview-churned", "text": "Call the users who left and ask why", "score": 100, "why": "You can't fix retention until you know why they leave." },
    { "id": "onboarding", "text": "Redesign the onboarding flow", "score": 50, "why": "Often part of the fix, but a guess until you've asked." },
    { "id": "more-features", "text": "Ship the roadmap features faster", "score": 15, "why": "More features rarely bring back people who already left." },
    { "id": "more-ads", "text": "Spend more on ads to replace them", "score": 0, "why": "Pours new users into a leaking bucket." }
  ]
}
```

Origins and Next: options carry a `year` instead of a `score`. All four years must differ, the facts must be real, and the question needs a `source`.

The bank is checked when the app loads and by `npm test` (unique ids, four options, scores and years valid, at least seven questions per game). Each game's questions are split into whole days of seven; when the bank runs out the days repeat in order. The bank has 21 questions per game, so three days.

## What was removed

This repository used to hold a different BizUp: a canvas world with fog of war, Monte Carlo forecasts and an AI-powered competitor lookup. That code was removed when the game became the daily quiz and is still in the git history. That includes `src/world/`, the simulation engine, `api/competitors.ts` with its `@anthropic-ai/sdk` dependency, `scripts/fetch-eurostat.mjs`, and the `recharts` and `@fontsource/patrick-hand` dependencies. The old event cards, validation quests and benchmark data were turned into Rise and Dig questions; their sources are shown on the Results screen.
