# Prompt: rebuild BizUp as a WonderHop-style daily startup-decision game

Copy everything below the line into a new Claude Code session opened in this repository.

---

## Your task

Replace the current BizUp game (a canvas doodle world with fog of war, Monte Carlo forecasts and wandering enemies) with a **daily startup-decision quiz** that works the way **WonderHop** (wonderhop.io) works. Keep the stack and the useful content. Throw away the world, the simulation and the setup flow.

The player answers startup decision questions by tapping one of four answer buttons. Good answers make them **rise**. Same questions for everyone each day, a timer on every question, points per answer, rating tiers and a shareable result.

Follow WonderHop's structure closely. The one deliberate difference: **answers are buttons, not typed text**, so there is no answer matching and no AI judge. Where this prompt and your own taste disagree, follow this prompt. Where this prompt says nothing, copy what WonderHop does.

## How WonderHop works (the model to copy)

- A free daily game in the browser. No account. An optional nickname.
- **Four games a day, seven questions each.** Everyone gets the same questions. New questions at midnight in one fixed timezone.
- Each game has a direction and an icon: **▲ Sky** (most common answer, you climb toward space), **▼ Abyss** (rarest answer, you sink toward the trench), **◀ Past** (oldest answer), **▶ Future** (newest answer).
- **A timer on every question:** 30 seconds, 40 seconds in Abyss.
- **Up to 100 points per answer**, 700 per game, 2,800 per day.
- **Rating tiers per answer:** Perfect (gold), Excellent, Great, OK, Weak.
- After the game the player sees every question's answers with how good each one was.
- The position of the character (up in the sky, down in the trench, back or forward in time) shows how well the player is doing.

## The new game: same structure, startup decisions

Name: keep **BizUp**. The app title, page title and package name stay `bizup`.

### The four daily games

| Game | Icon | Timer | The question | The four buttons | Best answer | The track they move along |
|---|---|---|---|---|---|---|
| **Rise** | ▲ | 30 s | A founder situation ("Your first 50 users stop using the app after a week. What do you do first?") | Four possible moves | The move experienced founders and investors rate highest | Garage → MVP → First customers → Pre-seed → Seed → Series A → Scale-up → Unicorn |
| **Dig** | ▼ | 40 s | A symptom ("Sign-ups are up, revenue is flat. What is the most likely cause?") | Four possible causes | The deepest true cause, not the surface symptom | Symptom → Surface → Data → Customers → Unit economics → Root cause → Bedrock |
| **Origins** | ◀ | 30 s | "Which came first?" about real companies or events ("Which of these startups was founded earliest?") | Four real companies/events | The **oldest** | Today → 2010s → 2000s → 1990s → 1980s → … |
| **Next** | ▶ | 30 s | "Which is most recent?" ("Which of these became a unicorn most recently?") | Four real companies/events | The **newest** | Today → next year → … → 2035 |

All four games use the same screens, timer, buttons and scoring code. Only the scoring rule and the track labels differ.

"Rise if answered correctly" is the core feeling: after every answer the character (a simple figure or emoji, no canvas) visibly moves along the game's vertical track by an amount proportional to the points. A Perfect answer is a big jump with a short gold flash. A Weak answer or a timeout barely moves.

### Scoring

- Each question has **exactly four options**. Every option has: `id`, `text`, `score` 0–100 (Rise/Dig) or `year` (Origins/Next), and `why` (one plain sentence on why it is good or bad, shown after answering).
- Rise and Dig: points = the chosen option's `score`. Exactly one option per question is 100. The others are graded, not just 0: a reasonable-but-second-best move might be 60, a common mistake 10. This partial credit is what makes it feel like WonderHop rather than right/wrong.
- Origins/Next: sort the four options by year. Oldest (or newest) = 100, second = 60, third = 30, fourth = 0. Write this as a pure function with tests.
- Tiers from points: **Perfect** 100 (gold), **Excellent** 80–99, **Great** 60–79, **OK** 30–59, **Weak** 0–29. Timeout = 0, Weak.
- Per game: total out of 700. Per day: total out of 2,800.
- Shuffle the order of the four buttons per question with the daily seed, so the best answer isn't always in the same place but everyone sees the same order.

### Screens (four, plain and white)

**UI rule: white background, black text, one accent colour, system font.** No canvas, no doodles, no Patrick Hand font, no gradients, no illustrations. Use big clear full-width buttons and generous spacing. It must work on a phone first (375 px wide) and look fine on desktop (centred column, max ~480 px).

1. **Home (today)**
   - Date, "BizUp: daily startup decisions", and a countdown to the next set.
   - Four big game buttons stacked vertically: icon, name, one-line goal ("Pick the move the best founders would make"), and status: *Play* / *Resume* / done with the score `540 / 700`.
   - The day total out of 2,800 once anything is played.
   - Links: *How to play*, optional nickname field.
2. **How to play**: one short page, the rules above in plain words, with the tier table.
3. **Game**
   - Top bar: back button, game icon and name, question `3 / 7`, game score so far.
   - A timer bar that shrinks, with seconds left. It turns red at 5 seconds.
   - The question text, big.
   - **Four answer buttons**, full width, stacked, labelled 1–4. Tap or press 1–4 to answer. One tap locks the answer; there is no changing it.
   - After answering (or timing out), reveal on the same screen: each button shows its points (or year) and colours by tier, the chosen one is outlined, and the chosen option's `why` appears below with a tier badge and points (`Great · +70`). On a timeout, show "Time's up · +0" and reveal all the same way.
   - On the right (or above, on mobile) the **vertical track** for this game, with stage labels and the player's marker moving up/down/back/forward as points add up.
   - A **Next** button (Enter also works) moves to the next question. No auto-advance, so the player has time to read the `why`.
4. **Results** (after question 7)
   - Score out of 700 and the tier row as squares, like WonderHop's share grid (🟨 Perfect, 🟩 Excellent, 🟦 Great, ⬜ OK, ⬛ Weak).
   - For each question: the question, the player's pick with points, all four options sorted best first with their score (or year) and `why`. Show a source link where the question has one.
   - **Share** button: copies text such as
     ```
     BizUp ▲ Rise 2026-12-07
     540/700
     🟨🟩🟦🟩⬛🟨🟩
     ```
   - *Back to today* button and the next unplayed game as a primary button.

### Daily rules

- The day's questions are chosen from the question bank with the seeded RNG in `src/engine/rng.ts`, seeded by the date string, so everyone gets the same set. Day boundary: midnight in `Europe/Vilnius` (one constant, easy to change).
- Each game can be played once per day. Progress is saved in `localStorage` after every answer. If the player leaves mid-question, that question counts as a timeout when they come back (so they can't look up answers).
- No archive, no unlimited mode, no paywall, no accounts, no backend. Leaderboard: leave a typed interface and a stub only.

## Reuse vs remove

**Keep and reuse**

- Vite + React + TypeScript + Vitest setup, `package.json` scripts, `vite.config.ts`, `.claude/launch.json`.
- `src/engine/rng.ts` (seeded mulberry32) for the daily pick and the button shuffle.
- The pattern in `src/storage.ts` (try/catch around localStorage), with a new key `bizup.daily.v1`.
- The pattern in `src/content.ts` (load and validate JSON content once), for the question bank.
- **Content:** mine `src/data/events.json` (situations, choices, consequences, sources), `src/data/quests.json` (validation steps) and `src/data/benchmarks.json` (real metrics with sources) for Rise and Dig questions. An event with its choices and consequences is almost a ready-made Rise question. Quests are the "best move" answers for validation questions. Benchmarks give Dig questions ("conversion is 0.1% on a B2C subscription, what's the most likely cause?"). Keep the `source` / `basis` links and show them on the Results screen.

**Remove**

- `src/world/` (canvas, doodles, map, entities), `src/ui/WorldScreen.tsx`, `ForecastPanel.tsx`, `SetupScreen.tsx`, `SetupExtras.tsx`, `GameOverScreen.tsx`, the old `dialogs.tsx`.
- The simulation engine: `fog`, `forecast`, `simulate`, `ledger`, `explain`, `events`, `quests`, `rules`, `game`, `team`, `countries`, `assumptions`, `aiEvents`, `realworld`, `dataSources`, `model`, `liveData.ts`, and their tests. Keep only what the new game imports.
- `api/competitors.ts`, `api/tsconfig.json` and the `@anthropic-ai/sdk` dependency: the game needs no server. (Mention in the README that they were removed, in case the team wants them back.)
- The `recharts` and `@fontsource/patrick-hand` dependencies.
- The old styles. Write a new small `styles.css`.

Delete with `git rm` so the history shows it. Remove `scripts/fetch-eurostat.mjs` unless a question uses its data.

## New code layout

```
src/
  engine/              Pure TypeScript, no React
    types.ts           Question, Option, GameId, Attempt, DayProgress, Tier
    rng.ts             (kept)
    daily.ts           todayKey(timezone), pickDailySet(bank, dateKey) -> 4 x 7 questions with seeded option order
    score.ts           pointsFor(question, optionId), yearRankPoints(), tierFor(points)
    progress.ts        start/answer/timeout/finish a game, totals, share text
    *.test.ts
  data/
    questions.json     The bank (see below)
  storage.ts           Daily progress in localStorage
  content.ts           Load + validate questions.json
  ui/
    HomeScreen.tsx
    HowToPlay.tsx
    GameScreen.tsx     Timer, four buttons, reveal, track
    Track.tsx          The vertical rise track
    ResultsScreen.tsx
  App.tsx              Simple screen switch, no router needed
```

## Question bank (`src/data/questions.json`)

```json
{
  "id": "rise-churn-week-one",
  "game": "rise",
  "prompt": "Your first 50 users stop opening the app after one week. What do you do first?",
  "source": { "name": "Y Combinator: How to talk to users", "url": "https://..." },
  "options": [
    { "id": "interview-churned", "text": "Call the users who left and ask why", "score": 100, "why": "You can't fix retention until you know why they leave." },
    { "id": "onboarding", "text": "Redesign the onboarding", "score": 50, "why": "Often part of the fix, but a guess until you've asked." },
    { "id": "more-features", "text": "Ship the features on your roadmap faster", "score": 15, "why": "More features rarely bring back people who already left." },
    { "id": "more-ads", "text": "Spend more on ads to replace them", "score": 0, "why": "Pours new users into a leaking bucket." }
  ]
}
```

- Exactly four options per question. Write the wrong options as tempting mistakes real founders make, not obviously silly ones, and keep all four similar in length so the best one doesn't stand out.
- Origins/Next options carry `year` instead of `score`, and all four years must differ. Only use real companies and real years; double-check them, and add a `source` for each question.
- Write **at least 3 full days** (3 × 4 × 7 = 84 questions) by hand, grounded in the existing JSON content and well-known startup practice. If the bank runs out, days repeat in order.
- Validate the bank on load (unique ids, every game has enough questions, exactly four options, scores 0–100 with exactly one 100 for Rise/Dig, four distinct years for Origins/Next) and test that validation.

## Done means

- `npm test` passes, with tests for: daily pick is deterministic per date and differs between dates; the option shuffle is deterministic; scoring and tiers; year-rank scoring; progress (one play per game per day, timeout on resume, totals); share text; bank validation.
- `npm run build` passes with no type errors.
- Running `npm run dev`, a player can: open Home, play all four games start to finish with the timer running, see the reveal after each answer, see the marker rise, see Results with all options and sources, copy the share text, reload the page and find their progress intact and finished games locked.
- The page is white and plain, readable at 375 px, and keyboard-only play works (1–4 to answer, Enter for Next).
- `README.md` is rewritten for the new game: what it is, how to play, how to run, folder structure, how to add questions.

Verify in the browser preview before calling it done, and commit in small steps on a new branch.
