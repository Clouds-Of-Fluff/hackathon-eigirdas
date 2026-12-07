// Hand-drawn doodle primitives on a 2D canvas: black ink on white, wobbly lines,
// smiling faces. Each shape takes a seed so it wobbles the same way every frame,
// plus a "boil" frame (0-2) that redraws the wobble a few times a second, like
// hand-drawn animation.

type Ctx = CanvasRenderingContext2D;

export const INK = '#1b1b1f';
export const PAPER = '#ffffff';
export const FONT = '"Patrick Hand", "Comic Sans MS", system-ui, sans-serif';

/** Stable pseudo-random number in [0, 1) from a seed. */
export function rand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const jit = (seed: number, i: number, amt: number) => (rand(seed * 31.7 + i * 7.13) - 0.5) * 2 * amt;

export function ink(ctx: Ctx, width = 2.4) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/**
 * Closed wobbly blob. With bumps > 0 it becomes a scalloped cloud (tree tops, bushes).
 */
export function blobPath(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  seed: number,
  bumps = 0,
  amp = 0,
  jitter = 1.2,
) {
  const n = Math.max(20, bumps * 6);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const b = bumps ? amp * Math.abs(Math.sin((t * bumps) / 2)) : 0;
    pts.push([
      x + Math.cos(t) * (rx + b) + jit(seed, i, jitter),
      y + Math.sin(t) * (ry + (b * ry) / rx) + jit(seed, i + 99, jitter),
    ]);
  }
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  ctx.beginPath();
  const start = mid(pts[n - 1], pts[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  ctx.closePath();
}

export function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, seed: number, wobble = 1.5) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2 + jit(seed, 1, wobble), (y1 + y2) / 2 + jit(seed, 2, wobble), x2, y2);
  ctx.stroke();
}

export function shadow(ctx: Ctx, x: number, y: number, rx: number) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

export type Mood = 'happy' | 'worried' | 'angry' | 'sleepy' | 'neutral';

export function face(ctx: Ctx, x: number, y: number, s: number, mood: Mood, color = INK) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8 * s;
  const ex = 7 * s;
  if (mood === 'sleepy') {
    for (const dx of [-ex, ex]) {
      ctx.beginPath();
      ctx.arc(x + dx, y - s, 3 * s, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }
  } else {
    for (const dx of [-ex, ex]) {
      ctx.beginPath();
      ctx.arc(x + dx, y, 1.9 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  if (mood === 'happy' || mood === 'sleepy') ctx.arc(x, y + 1 * s, 6 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 'worried') ctx.arc(x, y + 9 * s, 4.5 * s, 1.2 * Math.PI, 1.8 * Math.PI);
  else if (mood === 'angry') {
    ctx.moveTo(x - 5 * s, y + 6 * s);
    ctx.lineTo(x - 2 * s, y + 4 * s);
    ctx.lineTo(x + 1 * s, y + 6 * s);
    ctx.lineTo(x + 4 * s, y + 4 * s);
  } else {
    ctx.moveTo(x - 3 * s, y + 5 * s);
    ctx.lineTo(x + 3 * s, y + 5 * s);
  }
  ctx.stroke();
  if (mood === 'angry') {
    ctx.beginPath();
    ctx.moveTo(x - ex - 3 * s, y - 5 * s);
    ctx.lineTo(x - ex + 3 * s, y - 2.5 * s);
    ctx.moveTo(x + ex + 3 * s, y - 5 * s);
    ctx.lineTo(x + ex - 3 * s, y - 2.5 * s);
    ctx.stroke();
  }
}

export function grass(ctx: Ctx, x: number, y: number, seed: number, s = 1) {
  ink(ctx, 1.6);
  for (let i = 0; i < 3; i++) {
    const bx = x + (i - 1) * 6 * s + jit(seed, i, 1.5);
    ctx.beginPath();
    ctx.moveTo(bx - 2 * s, y);
    ctx.lineTo(bx, y - (6 + rand(seed + i) * 4) * s);
    ctx.lineTo(bx + 2 * s, y);
    ctx.stroke();
  }
}

export function stone(ctx: Ctx, x: number, y: number, seed: number, boil: number) {
  ink(ctx, 2);
  ctx.fillStyle = PAPER;
  blobPath(ctx, x, y, 8 + rand(seed) * 4, 6 + rand(seed + 1) * 3, seed + boil, 0, 0, 1.4);
  ctx.fill();
  ctx.stroke();
}

export function tree(ctx: Ctx, x: number, y: number, s: number, seed: number, hasFace: boolean, boil: number, mood: Mood = 'happy') {
  ink(ctx);
  ctx.fillStyle = PAPER;
  // trunk
  const tw = 11 * s;
  const top = y - 62 * s;
  ctx.beginPath();
  ctx.moveTo(x - tw, y);
  ctx.quadraticCurveTo(x - tw + 1, (y + top) / 2, x - tw + 2, top);
  ctx.lineTo(x + tw - 2, top);
  ctx.quadraticCurveTo(x + tw - 1, (y + top) / 2, x + tw, y);
  ctx.fill();
  ctx.stroke();
  // dark band under the canopy, like the sketch
  ctx.fillStyle = INK;
  ctx.fillRect(x - tw + 1, top, tw * 2 - 2, 9 * s);
  // canopy
  ctx.fillStyle = PAPER;
  blobPath(ctx, x, y - 100 * s, 48 * s, 42 * s, seed + boil, 8, 8 * s, 1.6);
  ctx.fill();
  ink(ctx);
  ctx.stroke();
  if (hasFace) face(ctx, x, y - 100 * s, s * 1.1, mood);
  grass(ctx, x - 22 * s, y + 2, seed + 5, s);
  grass(ctx, x + 24 * s, y + 3, seed + 9, s * 0.8);
}

export function rock(ctx: Ctx, x: number, y: number, s: number, seed: number, hasFace: boolean, boil: number) {
  ink(ctx);
  ctx.fillStyle = PAPER;
  blobPath(ctx, x, y - 14 * s, 24 * s, 18 * s, seed + boil, 0, 0, 2);
  ctx.fill();
  ctx.stroke();
  if (hasFace) face(ctx, x + 3 * s, y - 16 * s, s * 0.7, 'happy');
}

export function bush(ctx: Ctx, x: number, y: number, s: number, seed: number, hasFace: boolean, boil: number) {
  ink(ctx);
  ctx.fillStyle = PAPER;
  blobPath(ctx, x, y - 12 * s, 30 * s, 15 * s, seed + boil, 7, 5 * s, 1.2);
  ctx.fill();
  ctx.stroke();
  if (hasFace) face(ctx, x, y - 12 * s, s * 0.65, 'happy');
  grass(ctx, x + 30 * s, y + 2, seed + 3, 0.8);
}

export function heart(ctx: Ctx, x: number, y: number, s: number, fill: number) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x, y + 8 * s);
    ctx.bezierCurveTo(x - 13 * s, y - 1 * s, x - 9 * s, y - 12 * s, x, y - 5 * s);
    ctx.bezierCurveTo(x + 9 * s, y - 12 * s, x + 13 * s, y - 1 * s, x, y + 8 * s);
    ctx.closePath();
  };
  if (fill > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 14 * s, y - 14 * s, 28 * s * Math.min(1, fill), 28 * s);
    ctx.clip();
    path();
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
  }
  path();
  ink(ctx, 2.2);
  ctx.stroke();
}

/** The player: the startup itself. A teardrop creature with a pointy top. */
export function founder(
  ctx: Ctx,
  x: number,
  y: number,
  t: number,
  moving: boolean,
  facing: number,
  mood: Mood,
) {
  const bob = moving ? -Math.abs(Math.sin(t * 12)) * 3 : Math.sin(t * 2) * 0.8;
  const step = moving ? Math.sin(t * 12) * 4 : 0;
  shadow(ctx, x, y, 13);
  // legs
  ink(ctx, 2.2);
  line(ctx, x - 5, y - 9 + bob, x - 6 - step, y - 1, 11, 0.5);
  line(ctx, x + 5, y - 9 + bob, x + 6 + step, y - 1, 12, 0.5);
  // body
  const by = y + bob;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(x + 4 * facing, by - 48);
  ctx.bezierCurveTo(x + 22, by - 36, x + 19, by - 9, x, by - 9);
  ctx.bezierCurveTo(x - 19, by - 9, x - 22, by - 36, x + 4 * facing, by - 48);
  ctx.closePath();
  ctx.fill();
  ink(ctx, 2.4);
  ctx.stroke();
  // arms
  line(ctx, x - 15, by - 24, x - 21, by - 18 + step * 0.6, 13, 0.5);
  line(ctx, x + 15, by - 24, x + 21, by - 18 - step * 0.6, 14, 0.5);
  // eyes: two short strokes, looking the way we walk
  const ex = 3 * facing;
  ink(ctx, 2.2);
  line(ctx, x - 5 + ex, by - 31, x - 5 + ex, by - 25, 15, 0);
  line(ctx, x + 4 + ex, by - 31, x + 4 + ex, by - 25, 16, 0);
  if (mood === 'worried') {
    // sweat drop
    ctx.beginPath();
    ctx.moveTo(x + 18, by - 44);
    ctx.quadraticCurveTo(x + 23, by - 36, x + 18, by - 34);
    ctx.quadraticCurveTo(x + 13, by - 36, x + 18, by - 44);
    ink(ctx, 1.6);
    ctx.stroke();
  } else if (mood === 'happy') {
    ctx.beginPath();
    ctx.arc(x + ex * 0.5, by - 22, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ink(ctx, 1.8);
    ctx.stroke();
  }
  // speed lines like the sketch
  if (moving) {
    ink(ctx, 1.6);
    const back = -facing;
    for (let i = 0; i < 2; i++) line(ctx, x + back * (24 + i * 6), by - 30 + i * 9, x + back * (32 + i * 6), by - 30 + i * 9, 20 + i, 0.3);
  }
}

/** A tiny customer following you. */
export function follower(ctx: Ctx, x: number, y: number, seed: number, t: number) {
  const hop = Math.abs(Math.sin(t * 10 + seed)) * 2;
  shadow(ctx, x, y, 5);
  ink(ctx, 1.6);
  line(ctx, x - 2, y - 5, x - 3, y, seed, 0);
  line(ctx, x + 2, y - 5, x + 3, y, seed + 1, 0);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(x, y - 10 - hop, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(x - 2.5, y - 11 - hop, 1.4, 1.8);
  ctx.fillRect(x + 1.2, y - 11 - hop, 1.4, 1.8);
}

/** A quest giver. */
export function npc(ctx: Ctx, x: number, y: number, seed: number, t: number, done: boolean, boil: number) {
  shadow(ctx, x, y, 11);
  ink(ctx, 2.2);
  ctx.fillStyle = PAPER;
  // body
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 3);
  ctx.quadraticCurveTo(x - 10, y - 26, x, y - 27);
  ctx.quadraticCurveTo(x + 10, y - 26, x + 11, y - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // head
  blobPath(ctx, x, y - 38, 12, 11, seed + boil, 0, 0, 0.8);
  ctx.fill();
  ctx.stroke();
  face(ctx, x, y - 39, 0.55, done ? 'happy' : 'neutral');
  // speech bubble
  const by = y - 66 + Math.sin(t * 3 + seed) * 2;
  ctx.fillStyle = PAPER;
  blobPath(ctx, x, by, 11, 11, seed + 7, 0, 0, 0.6);
  ctx.fill();
  ink(ctx, 2);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(done ? '✓' : '!', x, by + 1);
}

/** A market event coming for you. Dark spiky blob with white angry face. */
export function enemy(ctx: Ctx, x: number, y: number, t: number, seed: number, icon: string, title: string) {
  const bob = Math.sin(t * 6 + seed) * 3;
  shadow(ctx, x, y, 18);
  ctx.fillStyle = INK;
  blobPath(ctx, x, y - 26 + bob, 22, 19, seed + Math.floor(t * 6) % 3, 10, 6, 1.5);
  ctx.fill();
  face(ctx, x, y - 27 + bob, 0.85, 'angry', PAPER);
  ctx.font = `20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, x, y - 64 + bob);
  ctx.font = `16px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = PAPER;
  ctx.strokeText(title, x, y - 86 + bob);
  ctx.fillStyle = INK;
  ctx.fillText(title, x, y - 86 + bob);
}

/** Thick, scribbly fog over a zone. alpha 0 = clear. */
export function fog(ctx: Ctx, x: number, y: number, r: number, alpha: number, seed: number, t: number) {
  if (alpha <= 0.01) return;
  const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r * 1.08);
  g.addColorStop(0, `rgba(232,232,236,${alpha})`);
  g.addColorStop(1, 'rgba(232,232,236,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
  ctx.fill();
  // drifting scribbles
  ctx.strokeStyle = `rgba(120,120,130,${alpha * 0.7})`;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 14; i++) {
    const a = rand(seed + i) * Math.PI * 2;
    const d = Math.sqrt(rand(seed + i * 3)) * r * 0.85;
    const cx = x + Math.cos(a) * d + Math.sin(t * 0.3 + i) * 8;
    const cy = y + Math.sin(a) * d + Math.cos(t * 0.25 + i) * 5;
    const w = 14 + rand(seed + i * 5) * 20;
    ctx.beginPath();
    ctx.arc(cx, cy, w, Math.PI * 1.1, Math.PI * 1.9);
    ctx.arc(cx + w * 0.9, cy + 2, w * 0.6, Math.PI * 1.1, Math.PI * 1.95);
    ctx.stroke();
  }
}

export function speech(ctx: Ctx, x: number, y: number, text: string) {
  ctx.font = `17px ${FONT}`;
  const lines = wrap(ctx, text, 260);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24;
  const h = lines.length * 20 + 16;
  const bx = x - w / 2;
  const by = y - h - 14;
  ctx.fillStyle = PAPER;
  ink(ctx, 2.2);
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 7, by + h);
  ctx.lineTo(x, by + h + 12);
  ctx.lineTo(x + 7, by + h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x, by + 9 + i * 20));
}

export function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
