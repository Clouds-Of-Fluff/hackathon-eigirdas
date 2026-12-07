# BizUp: daily startup decisions

A free browser game about startup decisions. It has two parts:

- **Startup flight 🚀:** write a short summary of your own startup. Claude writes seven questions about it (2 crisis, 2 competition, 3 critical thinking). Each question is a comet flying at your rocket. A good call dodges it and you reach a new planet; a miss drops you back a planet, and two misses in a row crash you back to Earth.
- **Today's four games:** four short daily games, seven questions each, the same questions for everyone. Good answers make you **rise**.

No account. Progress and an optional nickname are saved in your browser. The only server code is one function that asks Claude for the flight questions.

## Startup flight

**Why play it:** to test your venture before reality does, learn the challenges founders run into (crises, competitors, thinking traps), and see where you might need to pivot. The game opens with a short "Why fly?" screen that says this.

1. Write what your startup does, for whom, how it makes money and who you compete with (40–1,500 characters). The startup name is optional. The summary is sent to Claude through `api/flight.ts`.
2. Seven questions, 40 seconds each. As the timer runs down the comet gets closer.
3. Answers worth **60 points or more** dodge the comet and fly the rocket on to the next planet. The first time you reach a planet you get a "New planet" banner.
4. Below 60, or no answer in time, the comet hits and you fall back one planet. **Two misses in a row** crash you back to Earth.
5. The planets, from Earth: The Moon → Mars → Jupiter → Saturn → Neptune → Crystallis 💎 → Nova Prime ✨. Seven perfect calls reach Nova Prime. The results show where you ended, how far you got and which planets you found.
6. After every answer you see the best answer, why it's right, and the **startup principle** behind it with a source link. If you missed it, you also get a "Test your venture" step: what to check or where to consider a pivot.
7. After the flight, the **venture check** scores Crisis, Competition and Critical thinking separately and lists what to test for each question you missed. The review below repeats the principle for every question.
8. **New flight** starts again, with the last summary filled in.

If Claude can't be reached (no API key, rate limit, timeout or a reply that fails the checks), the flight uses 15 built-in questions from `src/data/flightQuestions.json` with your startup's name filled in, and says so.

### The theory

`src/data/theory.json` holds 15 startup principles. Each flight question names one in its `theory` field, and Claude must pick one from this list for every question it writes. Most come from sources this project already used: The Mom Test, YC's "How to talk to users", Paul Graham's "Do things that don't scale" and "Startup = Growth", the Atradius late-payment report, the EU's GDPR page, ChartMogul on churn, and the validation quests (talk to 10 people, landing page, pre-orders, €100 ad test). These are marked `"inRepo": true`. The rest are standard concepts linked to Wikipedia: crisis communication, bus factor, Porter's generic strategies, NDAs, employee retention, correlation vs causation and the sunk cost fallacy.

### API key

The flight needs an Anthropic API key on the server. Without one the game still works with the built-in questions.

- Locally: create `.env` in the project folder with `ANTHROPIC_API_KEY=...` and restart `npm run dev`. The dev server serves `/api/flight` itself.
- On Vercel: add `ANTHROPIC_API_KEY` under Project → Settings → Environment Variables. `api/flight.ts` runs as a serverless function.

The function uses `claude-opus-5-5` with structured JSON output, checks every reply (seven questions in the right category order, four answers each, exactly one worth 100) and shuffles the answers before showing them.

## The daily games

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
npx tsc -p api   # type-check the serverless function
```

### On a phone

The game is built phone first. To try it on your phone while developing, run `npm run dev:phone` and open the "Network" address it prints (like `http://192.168.1.20:5173`) on a phone on the same Wi-Fi. Windows may ask to allow Node.js through the firewall; allow it for private networks. For a link that works anywhere, deploy to Vercel. On the phone, "Add to Home Screen" opens it full screen like an app.

## Folder structure

```
api/
  flight.ts            POST /api/flight: summary in, seven questions out (Claude)
src/
  engine/              Pure TypeScript, no React
    types.ts           Question, Option, GameId, Attempt, DayProgress, FlightRun, Tier
    games.ts           The games: icon, timer, scoring rule, track stages; DODGE_POINTS
    flight.ts          Flight mix, built-in questions, checking Claude's reply, planets and flightPath()
    theory.ts          The principles, theoryFor(), ventureCheck() by category
    rng.ts             Seeded mulberry32 random numbers
    daily.ts           todayKey(), pickDailySet(): the day's 4 × 7 questions with seeded button order
    score.ts           pointsFor(), yearRankPoints(), tierFor()
    progress.ts        Start / answer / time out / resume a game, totals, share text
    validate.ts        Checks questions.json on load
    *.test.ts
  data/
    questions.json     The daily question bank
    flightQuestions.json  Built-in flight questions, used when Claude can't be reached
    theory.json        The startup principles behind the flight answers
  storage.ts           Daily progress, flight, last summary and nickname in localStorage (key bizup.daily.v1)
  content.ts           Loads and validates the bank once
  flightApi.ts         Calls /api/flight, falls back to the built-in questions
  leaderboard.ts       Leaderboard interface and a do-nothing stub
  ui/
    HomeScreen.tsx     Flight card, today's four games, countdown, day total, nickname
    HowToPlay.tsx
    useRound.ts        Shared round logic: timer, answer, next, keys, resume
    AnswerPanel.tsx    Timer bar, question, four buttons, reveal
    GameScreen.tsx     A daily game: AnswerPanel plus the track
    FlightIntake.tsx   "Why fly?" intro, startup summary form and launch countdown
    TheoryNote.tsx     Best answer, why it's right, the principle and what to test
    VentureCheck.tsx   Score by category and where to test or pivot
    FlightScreen.tsx   The flight: scene, HUD, altimeter, AnswerPanel
    SpaceScene.tsx     Rocket, comet, Earth, the planets and the banners (SVG + CSS animation)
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

This repository used to hold a different BizUp: a canvas world with fog of war, Monte Carlo forecasts and an AI-powered competitor lookup. That code was removed when the game became the daily quiz and is still in the git history. That includes `src/world/`, the simulation engine, `api/competitors.ts`, `scripts/fetch-eurostat.mjs`, and the `recharts` and `@fontsource/patrick-hand` dependencies. The old event cards, validation quests and benchmark data were turned into Rise and Dig questions; their sources are shown on the Results screen. (`@anthropic-ai/sdk` came back later for the startup flight.)
