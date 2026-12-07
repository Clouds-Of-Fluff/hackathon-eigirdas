// Draws one frame of the world and the HUD. No game logic here.

import type { Assumptions } from '../engine/types';
import { HEART_COUNT, VIEW_H, VIEW_W, WORLD_H } from './constants';
import {
  blobPath,
  bush,
  enemy,
  fog,
  follower,
  FONT,
  founder,
  grass,
  heart,
  ink,
  INK,
  line,
  npc,
  PAPER,
  rock,
  speech,
  stone,
  tree,
  type Mood,
} from './doodle';
import { HQ, ORACLE, RIVER, ZONES, type Npc, type Pt, type WorldMap } from './map';
import { fogSummary } from '../engine/fogText';

/** Fog thickness per evidence level: gut feeling is thick, paying data is clear. */
export const FOG_ALPHA = [0.94, 0.7, 0.4, 0] as const;

export interface EnemyView extends Pt {
  icon: string;
  title: string;
  seed: number;
}

export interface FrameInput {
  map: WorldMap;
  camera: Pt;
  time: number;
  player: Pt & { moving: boolean; facing: number; mood: Mood };
  followers: Pt[];
  enemy: EnemyView | null;
  doneQuests: string[];
  assumptions: Assumptions;
  startupName: string;
  /** Something the player can press E on, to show a prompt. */
  prompt: Pt | null;
  toast: string | null;
}

export interface HudInput {
  hearts: number;
  month: number;
  monthProgress: number;
  cash: number;
  customers: number;
  forecastLine: string;
  paused: boolean;
  hurtFlash: number;
}

type Ctx = CanvasRenderingContext2D;

const onScreen = (p: Pt, cam: Pt, pad = 160) =>
  p.x > cam.x - pad && p.x < cam.x + VIEW_W + pad && p.y > cam.y - pad && p.y < cam.y + VIEW_H + pad * 1.5;

export function drawFrame(ctx: Ctx, f: FrameInput) {
  const boil = Math.floor(f.time * 4) % 3;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-Math.round(f.camera.x), -Math.round(f.camera.y));

  drawRiver(ctx, f.time, boil);

  // flat ground details first
  for (const p of f.map.props) {
    if (!onScreen(p, f.camera)) continue;
    if (p.kind === 'grass') grass(ctx, p.x, p.y, p.seed, p.size);
    if (p.kind === 'stone') stone(ctx, p.x, p.y, p.seed, boil);
  }

  // everything with height, sorted by y so things in front overlap things behind
  type Item = { y: number; draw: () => void; actor?: boolean };
  const items: Item[] = [];
  for (const p of f.map.props) {
    if (!onScreen(p, f.camera) || p.kind === 'grass' || p.kind === 'stone') continue;
    if (p.kind === 'tree') items.push({ y: p.y, draw: () => tree(ctx, p.x, p.y, p.size, p.seed, p.face, boil) });
    if (p.kind === 'rock') items.push({ y: p.y, draw: () => rock(ctx, p.x, p.y, p.size, p.seed, p.face, boil) });
    if (p.kind === 'bush') items.push({ y: p.y, draw: () => bush(ctx, p.x, p.y, p.size, p.seed, p.face, boil) });
  }
  items.push({ y: HQ.y, draw: () => drawHq(ctx, f.startupName, boil) });
  items.push({ y: ORACLE.y, draw: () => drawOracle(ctx, f.time, boil) });

  const actors: Item[] = [];
  f.map.npcs.forEach((n: Npc) =>
    actors.push({ y: n.y, draw: () => npc(ctx, n.x, n.y, n.seed, f.time, f.doneQuests.includes(n.questId), boil) }),
  );
  f.followers.forEach((p, i) => actors.push({ y: p.y, draw: () => follower(ctx, p.x, p.y, i * 13, f.time) }));
  actors.push({
    y: f.player.y,
    draw: () => founder(ctx, f.player.x, f.player.y, f.time, f.player.moving, f.player.facing, f.player.mood),
  });
  if (f.enemy) {
    const e = f.enemy;
    actors.push({ y: e.y, draw: () => enemy(ctx, e.x, e.y, f.time, e.seed, e.icon, e.title) });
  }

  for (const it of [...items, ...actors].sort((a, b) => a.y - b.y)) it.draw();

  // fog over each zone, thinning as evidence grows
  for (const z of ZONES) {
    const level = f.assumptions[z.id].evidenceLevel;
    fog(ctx, z.x, z.y, z.r, FOG_ALPHA[level], z.x + z.y, f.time);
  }
  // you can always see yourself, your followers, enemies and quest givers through fog
  for (const it of actors.sort((a, b) => a.y - b.y)) it.draw();

  for (const z of ZONES) {
    const a = f.assumptions[z.id];
    const sum = fogSummary(a, []);
    drawZoneLabel(ctx, z.x, z.y - z.r * 0.25, z.name, a.evidenceLevel, `${sum.thickness}`, sum.short);
  }

  if (f.prompt) drawPrompt(ctx, f.prompt, f.time);
  if (f.toast) speech(ctx, f.player.x, f.player.y - 56, f.toast);

  ctx.restore();
}

function drawRiver(ctx: Ctx, t: number, boil: number) {
  const { x, w, bridgeY, bridgeH } = RIVER;
  ctx.fillStyle = INK;
  ctx.fillRect(x, 0, w, WORLD_H);
  // waves
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2;
  for (let y = 20; y < WORLD_H; y += 46) {
    const off = ((t * 30 + y * 3) % 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x + 18 + off * 0.3, y + off);
    ctx.quadraticCurveTo(x + 30, y - 6 + off, x + 42, y + off);
    ctx.quadraticCurveTo(x + 54, y + 6 + off, x + 66, y + off);
    ctx.stroke();
  }
  // banks with vertical stripes like the cliff in the sketch
  ink(ctx, 2.4);
  for (const bx of [x, x + w]) line(ctx, bx, 0, bx, WORLD_H, bx + boil, 3);
  // bridge
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - 10, bridgeY, w + 20, bridgeH);
  ink(ctx, 2.4);
  line(ctx, x - 10, bridgeY, x + w + 10, bridgeY, 3 + boil, 2);
  line(ctx, x - 10, bridgeY + bridgeH, x + w + 10, bridgeY + bridgeH, 4 + boil, 2);
  ink(ctx, 1.8);
  for (let px = x; px < x + w; px += 15) line(ctx, px, bridgeY + 3, px, bridgeY + bridgeH - 3, px + boil, 1);
}

function drawHq(ctx: Ctx, name: string, boil: number) {
  const { x, y } = HQ;
  ink(ctx, 2.6);
  ctx.fillStyle = PAPER;
  // walls
  ctx.beginPath();
  ctx.rect(x - 58, y - 64, 116, 64);
  ctx.fill();
  ctx.stroke();
  // roof
  ctx.beginPath();
  ctx.moveTo(x - 72, y - 62);
  ctx.lineTo(x, y - 112 + boil);
  ctx.lineTo(x + 72, y - 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // garage door
  ctx.beginPath();
  ctx.rect(x - 26, y - 40, 52, 40);
  ctx.stroke();
  ink(ctx, 1.6);
  for (let i = 1; i < 4; i++) line(ctx, x - 26, y - 40 + i * 10, x + 26, y - 40 + i * 10, i + boil, 0.6);
  // window with a face peeking
  ink(ctx, 2.2);
  ctx.beginPath();
  ctx.rect(x + 32, y - 54, 18, 16);
  ctx.stroke();
  // sign
  ctx.font = `bold 18px ${FONT}`;
  const tw = Math.min(170, ctx.measureText(name).width + 18);
  ctx.fillStyle = PAPER;
  ink(ctx, 2.2);
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, y - 140, tw, 26, 6);
  ctx.fill();
  ctx.stroke();
  line(ctx, x, y - 114, x, y - 108, 9, 0);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x, y - 126, tw - 10);
  ctx.font = `14px ${FONT}`;
  ctx.fillText('HQ', x - 40, y - 76);
}

function drawOracle(ctx: Ctx, t: number, boil: number) {
  tree(ctx, ORACLE.x, ORACLE.y, 1.45, 777, true, boil, 'sleepy');
  // sparkles
  ctx.fillStyle = INK;
  ctx.font = `18px ${FONT}`;
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const a = t * 0.8 + (i * Math.PI * 2) / 3;
    ctx.fillText('✦', ORACLE.x + Math.cos(a) * 95, ORACLE.y - 150 + Math.sin(a) * 40);
  }
  ctx.font = `16px ${FONT}`;
  ctx.fillText('the Oracle', ORACLE.x, ORACLE.y + 22);
}

function drawZoneLabel(ctx: Ctx, x: number, y: number, name: string, level: number, thickness: string, short: string) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = INK;
  const text = (t: string, ty: number, font: string) => {
    ctx.font = font;
    ctx.strokeText(t, x, ty);
    ctx.fillText(t, x, ty);
  };
  text(name, y, `bold 20px ${FONT}`);
  text(`${'●'.repeat(level)}${'○'.repeat(3 - level)} ${thickness}`, y + 21, `16px ${FONT}`);
  text(short, y + 40, `15px ${FONT}`);
}

function drawPrompt(ctx: Ctx, p: Pt, t: number) {
  const y = p.y - 92 + Math.sin(t * 5) * 3;
  ctx.fillStyle = PAPER;
  ink(ctx, 2);
  blobPath(ctx, p.x + 30, y, 13, 12, 5, 0, 0, 0.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('E', p.x + 30, y + 1);
}

function panel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = PAPER;
  ink(ctx, 2.4);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
}

export function drawHud(ctx: Ctx, h: HudInput) {
  // hearts in a pill, top left, like the sketch
  const shake = h.hurtFlash > 0 ? Math.sin(h.hurtFlash * 60) * 3 : 0;
  ctx.save();
  ctx.translate(shake, 0);
  ctx.fillStyle = PAPER;
  ink(ctx, 2.4);
  ctx.beginPath();
  ctx.roundRect(14, 12, 34 * HEART_COUNT + 18, 42, 20);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < HEART_COUNT; i++) heart(ctx, 40 + i * 34, 34, 1.15, Math.max(0, Math.min(1, h.hearts - i)));
  ctx.restore();

  // month and a little sun crossing the sky = time left this month
  panel(ctx, 14, 60, 222, 32);
  ctx.fillStyle = INK;
  ctx.font = `20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Month ${h.month}`, 28, 77);
  ink(ctx, 1.6);
  line(ctx, 112, 77, 222, 77, 1, 0);
  const sx = 112 + 110 * h.monthProgress;
  ctx.fillStyle = PAPER;
  ink(ctx, 2);
  ctx.beginPath();
  ctx.arc(sx, 77, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    line(ctx, sx + Math.cos(a) * 9, 77 + Math.sin(a) * 9, sx + Math.cos(a) * 11.5, 77 + Math.sin(a) * 11.5, i, 0);
  }

  // coins and followers, top right
  panel(ctx, VIEW_W - 250, 12, 236, 62);
  ctx.textAlign = 'right';
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = h.cash < 0 ? '#c00' : INK;
  const cash = `€${Math.round(h.cash).toLocaleString('en-US')}`;
  ctx.fillText(cash, VIEW_W - 30, 32);
  const cw = ctx.measureText(cash).width;
  ctx.fillStyle = PAPER;
  ink(ctx, 2);
  ctx.beginPath();
  ctx.arc(VIEW_W - 44 - cw, 32, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('€', VIEW_W - 44 - cw, 33);
  ctx.textAlign = 'right';
  ctx.font = `18px ${FONT}`;
  ctx.fillText(`${Math.floor(h.customers)} customers follow you`, VIEW_W - 30, 56);

  // the Oracle's whisper
  ctx.font = `18px ${FONT}`;
  const whisper = `✦ ${h.forecastLine}`;
  const ww = ctx.measureText(whisper).width + 34;
  panel(ctx, VIEW_W / 2 - ww / 2, VIEW_H - 44, ww, 32);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(whisper, VIEW_W / 2, VIEW_H - 27);

  if (h.paused) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** A little drawing of the founder for the setup screen. */
export function drawPortrait(ctx: Ctx, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h - 12);
  ctx.scale(1.8, 1.8);
  founder(ctx, 0, 0, t, false, 1, 'happy');
  ctx.restore();
}
