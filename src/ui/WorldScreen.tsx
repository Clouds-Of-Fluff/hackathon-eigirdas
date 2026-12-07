// The game: a top-down doodle world where your startup is the character.
// Engine state lives in `game` (React). Positions and animation live in refs,
// updated by a requestAnimationFrame loop.

import { useEffect, useMemo, useRef, useState } from 'react';
import { EVENT_CARDS, QUESTS } from '../content';
import { forecastHeadline } from '../engine/forecast';
import {
  advanceMonth,
  canAdvance,
  completeQuest,
  decideKillSwitch,
  gameForecast,
  resolveEvent,
  setTeamSize,
  startRaise,
} from '../engine/game';
import { runwayMonths } from '../engine/rules';
import { choiceImpacts, monthLedger } from '../engine/ledger';
import type { GameState } from '../engine/types';
import {
  ENEMY_ACCEL,
  ENEMY_MAX_SPEED,
  ENEMY_START_SPEED,
  ENEMY_TOUCH_DISTANCE,
  FOLLOWER_SPACING,
  INTERACT_RANGE,
  MAX_FOLLOWERS,
  MONTH_SECONDS,
  PLAYER_R,
  PLAYER_SPEED,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
} from '../world/constants';
import { followerCount, heartsFromRunway, moveActor, spawnPoint, stepToward } from '../world/entities';
import { generateMap, HQ, ORACLE, PLAYER_START, ZONES, zoneFor, type Pt } from '../world/map';
import { ZoneCard } from './ZoneCard';
import { drawFrame, drawHud } from '../world/render';
import { CATEGORY_ICON, money } from './format';
import {
  EventDialog,
  HqDialog,
  LedgerView,
  KillSwitchDialog,
  OracleDialog,
  PauseDialog,
  QuestDialog,
  type DialogState,
} from './dialogs';

interface Props {
  game: GameState;
  setGame: (g: GameState) => void;
  onRestart: () => void;
}

type Interactable = Pt & ({ kind: 'hq' } | { kind: 'oracle' } | { kind: 'quest'; questId: string });

interface Sim {
  time: number;
  player: Pt;
  moving: boolean;
  facing: number;
  trail: Pt[];
  target: Pt | null;
  goingTo: Interactable | null;
  enemy: (Pt & { cardId: string; age: number }) | null;
  monthTimer: number;
  keys: Set<string>;
  hurt: number;
  toast: { text: string; until: number } | null;
}

const KEY_DIRS: Record<string, [number, number]> = {
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0],
};

const isTyping = (e: Event) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
};

export function WorldScreen({ game, setGame, onRestart }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dialog, setDialogState] = useState<DialogState>(null);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  // Which fog zone the founder is standing in (only updated when it changes).
  const [zoneId, setZoneId] = useState<string | null>(null);
  const zoneRef = useRef<string | null>(null);
  const [hiddenZone, setHiddenZone] = useState<string | null>(null);

  const map = useMemo(() => generateMap(game.setup.seed, QUESTS), [game.setup.seed]);
  const forecast = useMemo(() => gameForecast(game), [game.state, game.assumptions, game.setup.seed]);
  const interactables = useMemo<Interactable[]>(
    () => [
      { kind: 'hq', ...HQ },
      { kind: 'oracle', ...ORACLE },
      ...map.npcs.map((n) => ({ kind: 'quest' as const, questId: n.questId, x: n.x, y: n.y })),
    ],
    [map],
  );

  // Refs so the animation loop always sees the latest values.
  const gameRef = useRef(game);
  gameRef.current = game;
  const forecastRef = useRef(forecast);
  forecastRef.current = forecast;
  const dialogRef = useRef(dialog);
  dialogRef.current = dialog;
  const sim = useRef<Sim>({
    time: 0,
    player: { ...PLAYER_START },
    moving: false,
    facing: 1,
    trail: [],
    target: null,
    goingTo: null,
    enemy: null,
    monthTimer: 0,
    keys: new Set(),
    hurt: 0,
    toast:
      game.state.month === 0
        ? { text: 'Walk around! Talk to people with a ! to clear the fog. The Oracle tree sees your future.', until: 8 }
        : null,
  });

  const setDialog = (d: DialogState) => {
    dialogRef.current = d;
    setDialogState(d);
  };

  const commit = (next: GameState) => {
    gameRef.current = next;
    setGame(next);
  };

  const say = (text: string, seconds = 4) => {
    sim.current.toast = { text, until: sim.current.time + seconds };
  };

  const nextMonth = () => {
    sim.current.monthTimer = 0;
    const before = gameRef.current;
    const next = advanceMonth(before, EVENT_CARDS);
    for (const e of next.log.slice(before.log.length)) {
      if (e.kind === 'raise' && e.outcome === 'closed') say(`Round closed! +€${e.amount.toLocaleString('en-US')} for ${Math.round(e.dilution * 100)}% of the company.`, 5);
      if (e.kind === 'raise' && e.outcome === 'failed') say(e.reason ?? 'The round fell through.', 5);
    }
    commit(next);
  };

  const interact = (it: Interactable) => {
    if (it.kind === 'hq') setDialog({ kind: 'hq' });
    if (it.kind === 'oracle') setDialog({ kind: 'oracle' });
    if (it.kind === 'quest') setDialog({ kind: 'quest', questId: it.questId });
  };

  const nearest = (): Interactable | null => {
    const p = sim.current.player;
    let best: Interactable | null = null;
    let bestD = INTERACT_RANGE;
    for (const it of interactables) {
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d < bestD) {
        best = it;
        bestD = d;
      }
    }
    return best;
  };

  // ---- input ---------------------------------------------------------------
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (KEY_DIRS[k]) {
        sim.current.keys.add(k);
        e.preventDefault();
        return;
      }
      if (k === 'escape' || k === 'p') {
        const d = dialogRef.current;
        if (!d) setDialog({ kind: 'pause' });
        else if (d.kind === 'pause' || d.kind === 'hq' || d.kind === 'oracle' || d.kind === 'quest') setDialog(null);
        return;
      }
      if (dialogRef.current) return;
      if ((k === 'e' || k === ' ' || k === 'enter') && (e.target as HTMLElement).tagName !== 'BUTTON') {
        const it = nearest();
        if (it) interact(it);
        e.preventDefault();
      }
      if (k === 'n' && canAdvance(gameRef.current)) nextMonth();
    };
    const up = (e: KeyboardEvent) => sim.current.keys.delete(e.key.toLowerCase());
    const blur = () => sim.current.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [interactables]);

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dialogRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = rect.width / VIEW_W;
    const cam = camera(sim.current.player);
    const p = { x: cam.x + (e.clientX - rect.left) / scale, y: cam.y + (e.clientY - rect.top) / scale };
    const hit = interactables.find((it) => Math.hypot(it.x - p.x, it.y - 40 - p.y) < 60); // hit the body, not the feet
    sim.current.goingTo = hit ?? null;
    sim.current.target = hit ? { x: hit.x, y: hit.y + 30 } : p;
  };

  // ---- game loop -----------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const update = (dt: number) => {
      const s = sim.current;
      const g = gameRef.current;
      s.time += dt;
      s.hurt = Math.max(0, s.hurt - dt);
      if (s.toast && s.time > s.toast.until) s.toast = null;
      if (g.status !== 'playing' || dialogRef.current) {
        s.moving = false;
        return;
      }

      // movement: keyboard first, otherwise walk to the clicked spot
      let dx = 0;
      let dy = 0;
      for (const k of s.keys) {
        const d = KEY_DIRS[k];
        if (d) {
          dx += d[0];
          dy += d[1];
        }
      }
      if (dx || dy) {
        s.target = null;
        s.goingTo = null;
      } else if (s.target) {
        const tx = s.target.x - s.player.x;
        const ty = s.target.y - s.player.y;
        const d = Math.hypot(tx, ty);
        if (d < 6) s.target = null;
        else {
          dx = tx / d;
          dy = ty / d;
        }
      }
      const len = Math.hypot(dx, dy);
      const before = s.player;
      if (len > 0) {
        const v = (PLAYER_SPEED * dt) / len;
        s.player = moveActor(s.player, dx * v, dy * v, PLAYER_R, map.solids);
        if (dx !== 0) s.facing = dx > 0 ? 1 : -1;
      }
      const moved = Math.hypot(s.player.x - before.x, s.player.y - before.y);
      s.moving = moved > 0.1;
      if (s.target && len > 0 && moved < 0.1) s.target = null; // stuck on a wall
      if (moved > 0.1) {
        s.trail.unshift({ ...s.player });
        s.trail.length = Math.min(s.trail.length, MAX_FOLLOWERS * FOLLOWER_SPACING + 2);
      }

      // arrived at something we clicked on
      if (s.goingTo && Math.hypot(s.goingTo.x - s.player.x, s.goingTo.y - s.player.y) < INTERACT_RANGE) {
        const it = s.goingTo;
        s.goingTo = null;
        s.target = null;
        interact(it);
        return;
      }

      // the event enemy hunts you down
      if (g.pendingEventId) {
        if (!s.enemy || s.enemy.cardId !== g.pendingEventId) {
          s.enemy = { ...spawnPoint(s.player, map.solids, s.time * 7), cardId: g.pendingEventId, age: 0 };
          say('Something is coming…', 2);
        }
        s.enemy.age += dt;
        const speed = Math.min(ENEMY_MAX_SPEED, ENEMY_START_SPEED + s.enemy.age * ENEMY_ACCEL);
        const pos = stepToward(s.enemy, s.player, speed, dt);
        s.enemy.x = pos.x;
        s.enemy.y = pos.y;
        if (Math.hypot(s.enemy.x - s.player.x, s.enemy.y - s.player.y) < ENEMY_TOUCH_DISTANCE) {
          setDialog({ kind: 'event' });
        }
        return; // time stands still while an event hunts you
      }
      s.enemy = null;

      if (g.killSwitch.status === 'pending') {
        setDialog({ kind: 'killswitch' });
        return;
      }

      if (canAdvance(g)) {
        s.monthTimer += dt;
        if (s.monthTimer >= MONTH_SECONDS) nextMonth();
      }
    };

    const draw = () => {
      const s = sim.current;
      const g = gameRef.current;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== VIEW_W * dpr) {
        canvas.width = VIEW_W * dpr;
        canvas.height = VIEW_H * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const runway = runwayMonths(g.state);
      const nFollow = followerCount(g.state.customers);
      const followers: Pt[] = [];
      for (let i = 1; i <= nFollow; i++) {
        const p = s.trail[i * FOLLOWER_SPACING] ?? s.trail[s.trail.length - 1];
        followers.push(p ? { x: p.x + Math.sin(i * 2.3) * 6, y: p.y + Math.cos(i * 1.7) * 4 } : { x: s.player.x - i * 8, y: s.player.y + 6 });
      }
      const here = ZONES.find((z) => Math.hypot(s.player.x - z.x, s.player.y - z.y) < z.r * 0.85)?.id ?? null;
      if (here !== zoneRef.current) {
        zoneRef.current = here;
        setZoneId(here);
      }
      const near = dialogRef.current ? null : nearest();
      const card = s.enemy ? EVENT_CARDS.find((c) => c.id === s.enemy!.cardId) : null;
      drawFrame(ctx, {
        map,
        camera: camera(s.player),
        time: s.time,
        player: {
          ...s.player,
          moving: s.moving,
          facing: s.facing,
          mood: g.state.month > 0 && runway < 4 ? 'worried' : 'happy',
        },
        followers,
        enemy: s.enemy && card ? { ...s.enemy, icon: CATEGORY_ICON[card.category], title: card.title, seed: 5 } : null,
        doneQuests: g.completedQuests,
        assumptions: g.assumptions,
        startupName: g.setup.startupName,
        prompt: near ? { x: near.x, y: near.y } : null,
        toast: s.toast?.text ?? null,
      });
      drawHud(ctx, {
        hearts: heartsFromRunway(runway, g.state.month),
        month: g.state.month,
        monthProgress: s.monthTimer / MONTH_SECONDS,
        cash: g.state.cash,
        customers: g.state.customers,
        forecastLine: forecastHeadline(forecastRef.current),
        paused: dialogRef.current?.kind === 'pause',
        hurtFlash: s.hurt,
      });
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [map, interactables]);

  // ---- dialogs -------------------------------------------------------------
  const pendingCard = EVENT_CARDS.find((c) => c.id === game.pendingEventId);
  const competitors = game.setup.competitors;
  const competitor = competitors.length ? competitors[game.state.month % competitors.length] : 'A competitor';
  const ledger = monthLedger(game);
  const quest = dialog?.kind === 'quest' ? QUESTS.find((q) => q.id === dialog.questId) : undefined;

  return (
    <div className="world-wrap">
      <canvas ref={canvasRef} className="world" onClick={onCanvasClick} aria-label="Game world" />
      <div className="world-buttons">
        <button onClick={() => canAdvance(game) && !dialog && nextMonth()} disabled={!canAdvance(game) || !!dialog} title="Skip to next month (N)">
          ⏩ next month
        </button>
        <button onClick={() => setDialog(dialog?.kind === 'pause' ? null : { kind: 'pause' })} title="Pause (Esc)">
          ⏸
        </button>
      </div>
      {zoneId && zoneId !== hiddenZone && !dialog && (
        <ZoneCard zoneId={zoneId as (typeof ZONES)[number]['id']} game={game} onClose={() => setHiddenZone(zoneId)} />
      )}
      {ledger && !dialog && (
        <details className="ledger-panel" open={ledgerOpen} onToggle={(e) => setLedgerOpen(e.currentTarget.open)}>
          <summary>
            Month {ledger.month}: {ledger.end - ledger.start >= 0 ? '+' : ''}
            {money(ledger.end - ledger.start)} · why?
          </summary>
          <LedgerView ledger={ledger} />
          <p className="small muted">Hover a line for the reason. Full story at HQ.</p>
        </details>
      )}
      <p className="controls">WASD / arrows or click to walk · E to talk · N skip month · Esc pause</p>

      {dialog?.kind === 'event' && pendingCard && (
        <EventDialog
          card={pendingCard}
          startup={game.setup.startupName}
          competitor={competitor}
          country={game.setup.country.name}
          impact={choiceImpacts(game, pendingCard)}
          onChoose={(choiceId) => {
            const next = resolveEvent(game, EVENT_CARDS, choiceId);
            const entry = next.log.at(-1);
            if (entry?.kind === 'event') {
              say(entry.consequence, 5);
              if (entry.cashImpact < 0) sim.current.hurt = 0.5;
            }
            sim.current.enemy = null;
            setDialog(null);
            commit(next);
          }}
        />
      )}
      {dialog?.kind === 'quest' && quest && (
        <QuestDialog
          quest={quest}
          game={game}
          onClose={() => setDialog(null)}
          onComplete={(observed) => {
            commit(completeQuest(game, quest, observed));
            setDialog(null);
            const names = [...new Set(quest.targets.map((t) => zoneFor(t.assumptionId).name))].join(' and ');
            say(`The fog over ${names} lifts a little!`, 4);
          }}
        />
      )}
      {dialog?.kind === 'oracle' && <OracleDialog game={game} forecast={forecast} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'hq' && (
        <HqDialog
          game={game}
          onClose={() => setDialog(null)}
          onTeam={(size) => commit(setTeamSize(game, size))}
          onRaise={() => {
            commit(startRaise(game));
            say('You start pitching investors. It takes a few months.', 4);
          }}
        />
      )}
      {dialog?.kind === 'killswitch' && (
        <KillSwitchDialog
          triggers={game.killSwitch.triggers}
          onDecide={(decision, reason) => {
            commit(decideKillSwitch(game, decision, reason));
            setDialog(null);
            say(decision === 'pivot' ? 'Time to change direction.' : 'Onward. You said why.', 3);
          }}
        />
      )}
      {dialog?.kind === 'pause' && <PauseDialog onResume={() => setDialog(null)} onRestart={onRestart} />}
    </div>
  );
}

function camera(p: Pt): Pt {
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2 - 30)),
  };
}
