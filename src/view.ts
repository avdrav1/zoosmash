// Drawing and screen layout. Reads state, never changes it.

import { T, GATE, BIOMES, SPECIES, FOODS, ITEMS, GOALS } from './data';
import type { FoodId, ItemId, SpeciesId } from './data';
import { hearts, needs, goalProgress } from './sim';
import type { State, Habitat } from './sim';

export interface View {
  w: number;
  h: number;
  u: number; // UI scale: 1 at 1024x768
  tile: number; // tile size in CSS pixels
  camX: number;
  camY: number;
  tool: string;
  selected: number | null; // habitat id shown in the panel
  drag: { habId: number; x: number; y: number; ok: boolean } | null;
  hand: { x: number; y: number; down?: boolean } | null; // where the guide hand points
  resetArmed: number; // seconds left to confirm a new zoo
}

export interface Btn {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  icon: string;
  swatch?: string;
  lock?: number;
}

export interface Layout {
  bar: Btn[];
  barTop: number;
  star: Btn;
  reset: Btn;
  goal: Btn;
  skip: Btn | null;
}

const PATH = '#e3c58f';
const VISITORS = ['🧒', '👧', '👦', '👩', '👨', '👵'];

// --------------------------------------------------------------- sprites

let DPR = 1;
const cache = new Map<string, HTMLCanvasElement>();
const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

export function setDpr(d: number): void {
  DPR = d;
  cache.clear();
}

/**
 * The one place art is drawn. Each icon is rendered once to an offscreen
 * canvas and reused. Replace this function to swap emoji for real art.
 */
export function sprite(
  ctx: CanvasRenderingContext2D, icon: string, cx: number, cy: number, size: number, alpha = 1, rot = 0,
): void {
  const px = Math.max(8, Math.round(size));
  const k = icon + '|' + px;
  let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    const d = Math.ceil(px * 1.5 * DPR);
    c.width = c.height = d;
    const g = c.getContext('2d')!;
    g.font = `${px * DPR}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(icon, d / 2, d / 2 + px * DPR * 0.06);
    cache.set(k, c);
  }
  const d = px * 1.5;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.drawImage(c, -d / 2, -d / 2, d, d);
    ctx.restore();
  } else {
    ctx.drawImage(c, cx - d / 2, cy - d / 2, d, d);
  }
  if (alpha !== 1) ctx.globalAlpha = 1;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function card(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, fill = '#fff', stroke = '#5b4a36'): void {
  rr(ctx, b.x, b.y, b.w, b.h, Math.min(14, b.h / 4));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left'): void {
  ctx.font = `bold ${Math.round(size)}px system-ui,sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3b2f22';
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------- layout

export function toolList(s: State): { id: string; icon: string; swatch?: string; lock?: number }[] {
  const L: { id: string; icon: string; swatch?: string; lock?: number }[] = [
    { id: 'hand', icon: '✋' },
    { id: 'hab:grass', icon: '', swatch: BIOMES.grass.color },
    { id: 'path', icon: '', swatch: PATH },
    { id: 'stand', icon: '🥤' },
  ];
  for (const id of Object.keys(SPECIES) as SpeciesId[]) {
    const sp = SPECIES[id];
    L.push({ id: 'animal:' + id, icon: sp.icon, lock: s.stars < sp.unlock ? sp.unlock : 0 });
  }
  for (const id of Object.keys(FOODS) as FoodId[])
    if (s.stars >= FOODS[id].unlock) L.push({ id: 'food:' + id, icon: FOODS[id].icon });
  for (const id of Object.keys(ITEMS) as ItemId[])
    if (s.stars >= ITEMS[id].unlock) L.push({ id: 'item:' + id, icon: ITEMS[id].icon });
  L.push({ id: 'vet', icon: '👩‍⚕️' }, { id: 'remove', icon: '❌' });
  return L;
}

export function layout(s: State, v: View): Layout {
  const u = v.u;
  const tools = toolList(s);
  const gap = 6;
  const size = Math.max(44, Math.min(64 * u, (v.w - gap) / tools.length - gap));
  const barH = size + gap * 2;
  let x = (v.w - (tools.length * (size + gap) - gap)) / 2;
  const bar = tools.map(t => {
    const b: Btn = { ...t, x, y: v.h - barH + gap, w: size, h: size };
    x += size + gap;
    return b;
  });
  const b48 = Math.max(48, 48 * u);
  const star: Btn = { id: 'star', icon: '⭐', x: 8, y: 8, w: Math.max(104, 104 * u), h: b48 };
  const reset: Btn = { id: 'reset', icon: '🔄', x: 8, y: star.y + star.h + 8, w: b48, h: b48 };
  const gw = Math.max(190, 190 * u);
  const goal: Btn = { id: 'goal', icon: '', x: v.w - gw - 8, y: 8, w: gw, h: b48 + 12 };
  const skip: Btn | null = s.goal < GOALS.length
    ? { id: 'skip', icon: '⏭️', x: goal.x + goal.w - b48 - 6, y: goal.y + 6, w: b48, h: b48 }
    : null;
  return { bar, barTop: v.h - barH, star, reset, goal, skip };
}

// ------------------------------------------------------------------ draw

function drawHabitat(ctx: CanvasRenderingContext2D, s: State, v: View, h: Habitat, ghost = false): void {
  const t = v.tile;
  const hx = ghost && v.drag ? v.drag.x : h.x;
  const hy = ghost && v.drag ? v.drag.y : h.y;
  const x = v.camX + hx * t, y = v.camY + hy * t, w = T.habSize * t;

  rr(ctx, x + 3, y + 3, w - 6, w - 6, t * 0.22);
  ctx.fillStyle = BIOMES[h.biome].color;
  ctx.fill();
  ctx.lineWidth = Math.max(3, t * 0.08);
  ctx.strokeStyle = v.selected === h.id ? '#fff' : '#8b5a2b';
  ctx.stroke();

  const at = (dx: number, dy: number): [number, number] => [x + (dx + 0.5) * t, y + (dy + 0.5) * t];

  // Shelter, bowl, items, poop.
  sprite(ctx, '🏠', ...at(3, 0), t * 0.7);
  const [bx, by] = at(0, 3);
  ctx.beginPath();
  ctx.ellipse(bx, by + t * 0.12, t * 0.32, t * 0.18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#a9713c';
  ctx.fill();
  if (h.food && h.bowl > 0) {
    const low = h.bowl < 20 && Math.floor(s.time * 3) % 2 === 0;
    sprite(ctx, FOODS[h.food].icon, bx, by - t * 0.08, t * 0.45, low ? 0.4 : 1);
  } else if (h.animals.length && Math.floor(s.time * 2) % 2 === 0) {
    sprite(ctx, '❗', bx, by - t * 0.1, t * 0.45);
  }
  h.items.forEach((it, i) => sprite(ctx, ITEMS[it].icon, ...at(i ? 0 : 3, i ? 0 : 3), t * 0.75));
  for (const p of h.poops) sprite(ctx, '💩', ...at(p.x, p.y), t * 0.42);

  // Animals.
  h.animals.forEach((a, i) => {
    const icon = SPECIES[a.species].icon;
    const n = hearts(h, a);
    if (a.status === 'dead') {
      const [ax, ay] = at(0.9 + i * 0.6, 2.2);
      sprite(ctx, icon, ax, ay, t * 0.7, 0.5, Math.PI / 2);
      sprite(ctx, '😇', ax + t * 0.3, ay - t * 0.35, t * 0.3);
    } else if (a.status === 'sick') {
      const [ax, ay] = at(0.9 + i * 0.6, 2.2);
      sprite(ctx, icon, ax, ay, t * 0.7);
      sprite(ctx, '🤢', ax + t * 0.3, ay - t * 0.35, t * 0.34);
    } else if (n === 0) {
      const [ax, ay] = at(2.6 - i * 0.15, 0.25 + i * 0.12); // hiding by the shelter
      sprite(ctx, icon, ax, ay, t * 0.5, 0.45);
    } else {
      const px = 0.7 + 1.6 * (0.5 + 0.5 * Math.sin(s.time * 0.25 + a.id * 2.1));
      const py = 0.9 + 1.5 * (0.5 + 0.5 * Math.sin(s.time * 0.19 + a.id * 1.3 + 1));
      const hop = Math.abs(Math.sin(s.time * 2 + a.id)) * t * 0.04;
      sprite(ctx, icon, x + (px + 0.5) * t, y + (py + 0.5) * t - hop, t * 0.75);
    }
  });

  // Hearts along the top edge.
  if (h.animals.length) {
    const n = Math.max(...h.animals.map(a => hearts(h, a)));
    for (let i = 0; i < 3; i++) sprite(ctx, '❤️', x + w / 2 + (i - 1) * t * 0.38, y + t * 0.3, t * 0.28, i < n ? 1 : 0.22);
  }
}

function drawPanel(ctx: CanvasRenderingContext2D, v: View, L: Layout, h: Habitat): void {
  const u = Math.max(1, v.u);
  const w = 330 * u, ht = 64 * u;
  const x = (v.w - w) / 2;
  const y = v.w < 900 ? L.goal.y + L.goal.h + 8 : 8;
  card(ctx, { x, y, w, h: ht });
  const cy = y + ht / 2;
  const first = h.animals[0];
  if (!first) {
    sprite(ctx, '❔', x + 34 * u, cy, 34 * u);
    return;
  }
  const sp = SPECIES[first.species];
  sprite(ctx, sp.icon, x + 32 * u, cy, 36 * u);
  const n = Math.max(...h.animals.map(a => hearts(h, a)));
  for (let i = 0; i < 3; i++) sprite(ctx, '❤️', x + (70 + i * 22) * u, cy, 18 * u, i < n ? 1 : 0.22);

  const nd = needs(h)!;
  const slots: [boolean, () => void][] = [
    [nd.biome, () => {
      rr(ctx, -13 * u, -13 * u, 26 * u, 26 * u, 6 * u);
      ctx.fillStyle = BIOMES[sp.biome].color;
      ctx.fill();
    }],
    [nd.food, () => sprite(ctx, FOODS[sp.food].icon, 0, 0, 26 * u)],
    [nd.friend, () => {
      if (sp.friend === 'buddy') {
        sprite(ctx, sp.icon, -7 * u, 0, 20 * u);
        sprite(ctx, sp.icon, 7 * u, 0, 20 * u);
      } else {
        sprite(ctx, ITEMS[sp.friend].icon, 0, 0, 26 * u);
      }
    }],
  ];
  slots.forEach(([met, paint], i) => {
    const sx = x + (160 + i * 50) * u;
    ctx.save();
    ctx.translate(sx, cy);
    ctx.globalAlpha = met ? 1 : 0.4;
    paint();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 21 * u, 0, Math.PI * 2);
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = met ? '#2e9e44' : '#d9534f';
    if (!met) ctx.setLineDash([5 * u, 4 * u]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    sprite(ctx, met ? '✅' : '❌', sx + 15 * u, cy + 15 * u, 13 * u);
  });

  if (h.animals.some(a => a.status !== 'ok')) {
    sprite(ctx, h.animals.some(a => a.status === 'dead') ? '😇' : '🤢', x + w - 52 * u, cy, 24 * u);
    sprite(ctx, '👩‍⚕️', x + w - 24 * u, cy, 24 * u);
  }
}

function drawGoal(ctx: CanvasRenderingContext2D, s: State, v: View, L: Layout): void {
  const g = GOALS[s.goal];
  const b = L.goal;
  const u = Math.max(1, v.u);
  card(ctx, b, '#fff8dc');
  const cy = b.y + b.h / 2;
  if (!g) {
    sprite(ctx, '🏆', b.x + b.w / 2, cy, 34 * u);
    return;
  }
  const p = goalProgress(s)!;
  let x = b.x + 24 * u;
  if (g.kind === 'hearts') {
    sprite(ctx, SPECIES[g.species].icon, x, cy - 8 * u, 28 * u);
    for (let i = 0; i < g.n; i++) sprite(ctx, '❤️', x + (26 + i * 17) * u, cy - 8 * u, 14 * u, i < p[0] ? 1 : 0.25);
  } else {
    sprite(ctx, g.kind === 'wows' ? '🤩' : '🥤', x, cy - 8 * u, 28 * u);
    label(ctx, `${p[0]}/${p[1]}`, x + 22 * u, cy - 8 * u, 17 * u);
  }
  sprite(ctx, '⭐', x - 4 * u, cy + 18 * u, 14 * u);
  label(ctx, '+' + g.stars, x + 8 * u, cy + 18 * u, 14 * u);
  if (L.skip) {
    card(ctx, L.skip, '#fff');
    sprite(ctx, '⏭️', L.skip.x + L.skip.w / 2, L.skip.y + L.skip.h / 2, L.skip.w * 0.5);
  }
}

export function draw(ctx: CanvasRenderingContext2D, s: State, v: View, L: Layout): void {
  const t = v.tile, ox = v.camX, oy = v.camY, b = T.start;
  ctx.fillStyle = '#8aa07c';
  ctx.fillRect(0, 0, v.w, v.h);

  // Unlocked ground with a faint grid.
  const gx = ox + b.x0 * t, gy = oy + b.y0 * t;
  const gw = (b.x1 - b.x0 + 1) * t, gh = (b.y1 - b.y0 + 1) * t;
  ctx.fillStyle = '#cdeab0';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = 'rgba(0,0,0,0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= b.x1 - b.x0 + 1; i++) {
    ctx.moveTo(gx + i * t, gy);
    ctx.lineTo(gx + i * t, gy + gh);
  }
  for (let j = 0; j <= b.y1 - b.y0 + 1; j++) {
    ctx.moveTo(gx, gy + j * t);
    ctx.lineTo(gx + gw, gy + j * t);
  }
  ctx.stroke();

  // Paths and gate.
  ctx.fillStyle = PATH;
  for (const k in s.paths) {
    const [px, py] = k.split(',').map(Number);
    ctx.fillRect(ox + px * t + 1, oy + py * t + 1, t - 2, t - 2);
  }
  ctx.fillRect(ox + GATE.x * t + 1, oy + GATE.y * t + 1, t - 2, t - 2);
  sprite(ctx, '⛩️', ox + (GATE.x + 0.5) * t, oy + (GATE.y + 0.5) * t, t * 0.8);
  if (s.extras.length) label(ctx, '+' + s.extras.length, ox + (GATE.x + 1.1) * t, oy + (GATE.y + 0.5) * t, t * 0.3);

  for (const st of s.stands) {
    rr(ctx, ox + st.x * t + 4, oy + st.y * t + 4, t - 8, t - 8, t * 0.15);
    ctx.fillStyle = '#ffd1dc';
    ctx.fill();
    sprite(ctx, '🥤', ox + (st.x + 0.5) * t, oy + (st.y + 0.5) * t, t * 0.6);
  }

  for (const h of s.habitats) if (!v.drag || v.drag.habId !== h.id) drawHabitat(ctx, s, v, h);

  // Visitors with thought bubbles.
  for (const p of s.visitors) {
    const px = ox + (p.x + 0.5) * t, py = oy + (p.y + 0.5) * t;
    const bob = p.mode === 'walk' ? Math.abs(Math.sin(s.time * 8 + p.id)) * t * 0.05 : 0;
    sprite(ctx, VISITORS[p.id % VISITORS.length], px, py - bob, t * 0.55);
    if (p.bubble) {
      ctx.beginPath();
      ctx.arc(px + t * 0.25, py - t * 0.6, t * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#5b4a36';
      ctx.stroke();
      sprite(ctx, p.bubble, px + t * 0.25, py - t * 0.6, t * 0.36);
    }
  }

  for (const vt of s.vets) {
    const px = ox + (vt.x + 0.5) * t, py = oy + (vt.y + 0.5) * t;
    sprite(ctx, '👩‍⚕️', px, py, t * 0.7);
    if (vt.animalId != null) sprite(ctx, '💊', px + t * 0.4, py - t * 0.4 - Math.abs(Math.sin(s.time * 5)) * t * 0.1, t * 0.34);
  }

  for (const f of s.fx) {
    const k = Math.max(0, f.t / 1.2);
    sprite(ctx, f.icon, ox + (f.x + 0.5) * t, oy + (f.y + 0.5 - (1 - k) * 0.9) * t, t * 0.5, Math.min(1, k * 2));
  }

  // A habitat being dragged to a new spot.
  if (v.drag) {
    const h = s.habitats.find(h => h.id === v.drag!.habId);
    if (h) {
      ctx.globalAlpha = 0.75;
      drawHabitat(ctx, s, v, h, true);
      ctx.globalAlpha = 1;
      ctx.fillStyle = v.drag.ok ? 'rgba(46,158,68,0.25)' : 'rgba(217,83,79,0.4)';
      ctx.fillRect(ox + v.drag.x * t, oy + v.drag.y * t, T.habSize * t, T.habSize * t);
    }
  }

  // ---- interface
  card(ctx, L.star);
  sprite(ctx, '⭐', L.star.x + L.star.h / 2, L.star.y + L.star.h / 2, L.star.h * 0.55);
  label(ctx, String(s.stars), L.star.x + L.star.h, L.star.y + L.star.h / 2, L.star.h * 0.5);

  card(ctx, L.reset, v.resetArmed > 0 ? '#ffb3ae' : '#fff');
  sprite(ctx, v.resetArmed > 0 ? '❗' : '🔄', L.reset.x + L.reset.w / 2, L.reset.y + L.reset.h / 2, L.reset.w * 0.5);

  drawGoal(ctx, s, v, L);

  const sel = s.habitats.find(h => h.id === v.selected);
  if (sel) drawPanel(ctx, v, L, sel);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(0, L.barTop, v.w, v.h - L.barTop);
  for (const bt of L.bar) {
    const on = v.tool === bt.id;
    card(ctx, bt, on ? '#ffe27a' : '#fff', on ? '#c77700' : '#5b4a36');
    const cx = bt.x + bt.w / 2, cy = bt.y + bt.h / 2;
    if (bt.swatch) {
      rr(ctx, cx - bt.w * 0.28, cy - bt.h * 0.28, bt.w * 0.56, bt.h * 0.56, bt.w * 0.1);
      ctx.fillStyle = bt.swatch;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = bt.id === 'path' ? '#b9975b' : '#8b5a2b';
      ctx.stroke();
    } else if (bt.lock) {
      sprite(ctx, bt.icon, cx, cy - bt.h * 0.1, bt.w * 0.5, 0.35);
      sprite(ctx, '🔒', cx - bt.w * 0.22, cy + bt.h * 0.28, bt.w * 0.24);
      label(ctx, bt.lock + '⭐', cx - bt.w * 0.06, cy + bt.h * 0.28, bt.w * 0.22);
    } else {
      sprite(ctx, bt.icon, cx, cy, bt.w * 0.58);
    }
  }

  if (v.hand) {
    const bob = Math.sin(s.time * 6) * 6;
    // Buttons are pointed at from above so the hand never covers them.
    if (v.hand.down) sprite(ctx, '👇', v.hand.x, v.hand.y - 34 + bob, 52 * Math.max(1, v.u));
    else sprite(ctx, '👆', v.hand.x, v.hand.y + 30 + bob, 52 * Math.max(1, v.u));
  }
}
