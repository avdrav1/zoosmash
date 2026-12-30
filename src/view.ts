// Drawing and screen layout. Reads state, never changes it.

import { T, GATE, BIOMES, SPECIES, FOODS, ITEMS, GOALS } from './data';
import type { FoodId, ItemId, SpeciesId } from './data';
import { hearts, needs, goalProgress } from './sim';
import { walkable, habitatAt, standAt } from './sim';
import type { State, Habitat } from './sim';
import { ART, INK } from './art';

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

const PATH = '#ecd9a6';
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
  ctx: CanvasRenderingContext2D, icon: string, cx: number, cy: number, size: number, alpha = 1, rot = 0, flip = false,
): void {
  const px = Math.max(8, Math.round(size));
  const k = icon + '|' + px;
  let c = cache.get(k);
  if (!c) {
    c = document.createElement('canvas');
    const d = Math.ceil(px * 1.5 * DPR);
    c.width = c.height = d;
    const g = c.getContext('2d')!;
    const art = ART[icon];
    if (art) {
      g.translate(d / 2, d / 2);
      const k = ((px * DPR) / 100) * 1.22; // art fills a little more than its nominal size
      g.scale(k, k);
      art(g);
    } else {
      g.font = `${px * DPR}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(icon, d / 2, d / 2 + px * DPR * 0.06);
    }
    cache.set(k, c);
  }
  const d = px * 1.5;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (rot || flip) {
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(c, -d / 2, -d / 2, d, d);
    ctx.restore();
  } else {
    ctx.drawImage(c, cx - d / 2, cy - d / 2, d, d);
  }
  if (alpha !== 1) ctx.globalAlpha = 1;
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number): void {
  ctx.fillStyle = 'rgba(40,60,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A small repeatable number for a tile, used to scatter scenery. */
const hash = (x: number, y: number): number => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 100;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function card(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, fill = '#fff9ea', stroke = INK, lift = 3): void {
  const r = Math.min(16, b.h / 3.2);
  rr(ctx, b.x, b.y + lift, b.w, b.h, r);
  ctx.fillStyle = 'rgba(60,40,20,0.28)';
  ctx.fill();
  rr(ctx, b.x, b.y, b.w, b.h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left'): void {
  ctx.font = `800 ${Math.round(size)}px ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------- layout

export function toolList(s: State): { id: string; icon: string; lock?: number }[] {
  const L: { id: string; icon: string; lock?: number }[] = [
    { id: 'hand', icon: '✋' },
    { id: 'hab:grass', icon: 'hab:grass' },
    { id: 'path', icon: 'path' },
    { id: 'stand', icon: 'stand' },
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
  const x = v.camX + hx * t, y = v.camY + hy * t, w = T.habSize * t, r = t * 0.28;

  // Drop shadow, ground, and a few lighter patches.
  rr(ctx, x + 5, y + 10, w - 10, w - 10, r);
  ctx.fillStyle = 'rgba(40,60,20,0.25)';
  ctx.fill();
  rr(ctx, x + 5, y + 5, w - 10, w - 10, r);
  ctx.fillStyle = BIOMES[h.biome].color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.17)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x + w * (0.15 + 0.007 * hash(h.id + i, i * 7)), y + w * (0.2 + 0.0065 * hash(i * 13, h.id + i)), t * 0.55, t * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Fence: a two-tone rail with posts.
  if (v.selected === h.id) {
    rr(ctx, x + 1, y + 1, w - 2, w - 2, r + 4);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
  rr(ctx, x + 5, y + 5, w - 10, w - 10, r);
  ctx.lineWidth = Math.max(5, t * 0.13);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = Math.max(2.5, t * 0.07);
  ctx.strokeStyle = '#d9a164';
  ctx.stroke();
  const n = T.habSize * 2, pr = Math.max(2.5, t * 0.07);
  ctx.fillStyle = '#a06a35';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  for (let k = 1; k < n; k++) {
    const f = 5 + ((w - 10) * k) / n;
    for (const [px, py] of [[x + f, y + 5], [x + f, y + w - 5], [x + 5, y + f], [x + w - 5, y + f]]) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  const at = (dx: number, dy: number): [number, number] => [x + (dx + 0.5) * t, y + (dy + 0.5) * t];

  // Shelter, bowl, items, poop.
  const [sx, sy] = at(2.95, 0.1);
  shadow(ctx, sx, sy + t * 0.3, t * 0.36);
  sprite(ctx, '🏠', sx, sy, t * 0.8);
  const [bx, by] = at(0.1, 2.95);
  sprite(ctx, 'bowl', bx, by + t * 0.08, t * 0.6);
  if (h.food && h.bowl > 0) {
    const low = h.bowl < 20 && Math.floor(s.time * 3) % 2 === 0;
    sprite(ctx, FOODS[h.food].icon, bx, by - t * 0.12, t * 0.4, low ? 0.4 : 1);
  } else if (h.animals.length && Math.floor(s.time * 2) % 2 === 0) {
    sprite(ctx, '❗', bx, by - t * 0.3, t * 0.45);
  }
  h.items.forEach((it, i) => {
    const [ix, iy] = at(i ? 0.1 : 2.9, i ? 0.1 : 2.85);
    shadow(ctx, ix, iy + t * 0.34, t * 0.34);
    sprite(ctx, ITEMS[it].icon, ix, iy, t * 0.85);
  });
  for (const p of h.poops) sprite(ctx, '💩', ...at(p.x, p.y), t * 0.42);

  // Animals.
  h.animals.forEach((a, i) => {
    const icon = SPECIES[a.species].icon;
    const n = hearts(h, a);
    if (a.status === 'dead') {
      const [ax, ay] = at(0.75 + i * 0.85, 2.1);
      sprite(ctx, icon, ax, ay + t * 0.15, t * 0.8, 0.6, Math.PI / 2);
      sprite(ctx, '😇', ax, ay - t * 0.45, t * 0.42);
    } else if (a.status === 'sick') {
      const [ax, ay] = at(0.75 + i * 0.85, 2.1);
      shadow(ctx, ax, ay + t * 0.36, t * 0.3);
      sprite(ctx, icon, ax, ay, t * 0.8);
      sprite(ctx, '🤢', ax + t * 0.36, ay - t * 0.42, t * 0.36);
    } else if (n === 0) {
      const [ax, ay] = at(2.35 - i * 0.2, 0.3 + i * 0.1); // hiding by the shelter
      sprite(ctx, icon, ax, ay, t * 0.55, 0.5);
    } else {
      const ph = s.time * 0.25 + a.id * 2.1;
      const px = 0.7 + 1.6 * (0.5 + 0.5 * Math.sin(ph));
      const py = 0.95 + 1.4 * (0.5 + 0.5 * Math.sin(s.time * 0.19 + a.id * 1.3 + 1));
      const hop = Math.abs(Math.sin(s.time * 3 + a.id)) * t * 0.05;
      const ax = x + (px + 0.5) * t, ay = y + (py + 0.5) * t;
      shadow(ctx, ax, ay + t * 0.36, t * 0.3);
      sprite(ctx, icon, ax, ay - hop, t * 0.88, 1, 0, Math.cos(ph) < 0);
    }
  });

  // Hearts along the top edge.
  if (h.animals.length) {
    const n = Math.max(...h.animals.map(a => hearts(h, a)));
    for (let i = 0; i < 3; i++) sprite(ctx, '❤️', x + w / 2 + (i - 1) * t * 0.4, y + t * 0.34, t * 0.32, i < n ? 1 : 0.25);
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
    sprite(ctx, g.kind === 'wows' ? '🤩' : 'stand', x, cy - 8 * u, 28 * u);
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
  ctx.fillStyle = '#7fb46a';
  ctx.fillRect(0, 0, v.w, v.h);

  // Checkered lawn with scattered tufts and flowers on empty tiles.
  for (let ty = b.y0; ty <= b.y1; ty++) {
    for (let tx = b.x0; tx <= b.x1; tx++) {
      ctx.fillStyle = (tx + ty) % 2 ? '#c4e69d' : '#b8de90';
      ctx.fillRect(ox + tx * t, oy + ty * t, t + 0.5, t + 0.5);
      const k = hash(tx, ty);
      if (k < 16 && !walkable(s, tx, ty) && !standAt(s, tx, ty) && !habitatAt(s, tx, ty))
        sprite(ctx, k < 10 ? 'tuft' : 'flower', ox + (tx + 0.5) * t, oy + (ty + 0.5) * t, t * 0.42);
    }
  }

  // Hedge around the zoo, open at the gate.
  for (let tx = b.x0 - 1; tx <= b.x1 + 1; tx++) {
    sprite(ctx, 'bush', ox + (tx + 0.5) * t, oy + (b.y0 - 0.5) * t, t);
    if (tx !== GATE.x) sprite(ctx, 'bush', ox + (tx + 0.5) * t, oy + (b.y1 + 1.5) * t, t);
  }
  for (let ty = b.y0; ty <= b.y1; ty++) {
    sprite(ctx, 'bush', ox + (b.x0 - 0.5) * t, oy + (ty + 0.5) * t, t);
    sprite(ctx, 'bush', ox + (b.x1 + 1.5) * t, oy + (ty + 0.5) * t, t);
  }

  // Paths: sandy tiles with a darker edge wherever the path stops.
  const edge = Math.max(2, t * 0.07);
  const pathTile = (px: number, py: number): void => {
    const x = ox + px * t, y = oy + py * t;
    ctx.fillStyle = PATH;
    ctx.fillRect(x, y, t + 0.5, t + 0.5);
    ctx.fillStyle = '#c9ab72';
    if (!walkable(s, px, py - 1)) ctx.fillRect(x, y, t, edge);
    if (!walkable(s, px, py + 1) && !(px === GATE.x && py === GATE.y)) ctx.fillRect(x, y + t - edge, t, edge);
    if (!walkable(s, px - 1, py)) ctx.fillRect(x, y, edge, t);
    if (!walkable(s, px + 1, py)) ctx.fillRect(x + t - edge, y, edge, t);
    ctx.fillStyle = '#dcc48c';
    const k = hash(px, py);
    ctx.beginPath();
    ctx.ellipse(x + t * (0.25 + (k % 5) * 0.1), y + t * (0.3 + (k % 3) * 0.15), t * 0.06, t * 0.045, 0, 0, Math.PI * 2);
    ctx.ellipse(x + t * (0.7 - (k % 4) * 0.08), y + t * (0.7 - (k % 2) * 0.2), t * 0.05, t * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const k in s.paths) {
    const [px, py] = k.split(',').map(Number);
    pathTile(px, py);
  }
  pathTile(GATE.x, GATE.y);
  sprite(ctx, '⛩️', ox + (GATE.x + 0.5) * t, oy + (GATE.y + 0.42) * t, t * 1.05);
  if (s.extras.length) label(ctx, '+' + s.extras.length, ox + (GATE.x + 1.15) * t, oy + (GATE.y + 0.5) * t, t * 0.3);

  for (const st of s.stands) {
    const cx = ox + (st.x + 0.5) * t, cy = oy + (st.y + 0.5) * t;
    shadow(ctx, cx, cy + t * 0.4, t * 0.4);
    sprite(ctx, 'stand', cx, cy, t * 0.85);
  }

  for (const h of s.habitats) if (!v.drag || v.drag.habId !== h.id) drawHabitat(ctx, s, v, h);

  // Visitors with thought bubbles.
  for (const p of s.visitors) {
    const px = ox + (p.x + 0.5) * t, py = oy + (p.y + 0.5) * t;
    const bob = p.mode === 'walk' ? Math.abs(Math.sin(s.time * 8 + p.id)) * t * 0.06 : 0;
    shadow(ctx, px, py + t * 0.29, t * 0.18);
    sprite(ctx, VISITORS[p.id % VISITORS.length], px, py - bob, t * 0.62);
    if (p.bubble) {
      const bx = px + t * 0.3, by = py - t * 0.62;
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + t * 0.12, py - t * 0.34, t * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, t * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      sprite(ctx, p.bubble, bx, by, t * 0.4);
    }
  }

  for (const vt of s.vets) {
    const px = ox + (vt.x + 0.5) * t, py = oy + (vt.y + 0.5) * t;
    shadow(ctx, px, py + t * 0.33, t * 0.2);
    sprite(ctx, '👩‍⚕️', px, py, t * 0.72);
    if (vt.animalId != null) sprite(ctx, '💊', px + t * 0.4, py - t * 0.4 - Math.abs(Math.sin(s.time * 5)) * t * 0.1, t * 0.34);
  }

  for (const f of s.fx) {
    const k = Math.max(0, f.t / 1.2);
    sprite(ctx, f.icon, ox + (f.x + 0.5) * t, oy + (f.y + 0.5 - (1 - k) * 0.9) * t, t * 0.55, Math.min(1, k * 2));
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
  sprite(ctx, '⭐', L.star.x + L.star.h / 2, L.star.y + L.star.h / 2, L.star.h * 0.62);
  label(ctx, String(s.stars), L.star.x + L.star.h, L.star.y + L.star.h / 2 + 1, L.star.h * 0.52);

  card(ctx, L.reset, v.resetArmed > 0 ? '#ffb3ae' : '#fff9ea');
  sprite(ctx, v.resetArmed > 0 ? '❗' : '🔄', L.reset.x + L.reset.w / 2, L.reset.y + L.reset.h / 2, L.reset.w * 0.6);

  drawGoal(ctx, s, v, L);

  const sel = s.habitats.find(h => h.id === v.selected);
  if (sel) drawPanel(ctx, v, L, sel);

  // Build bar: a wooden shelf of buttons.
  ctx.fillStyle = INK;
  ctx.fillRect(0, L.barTop - 3, v.w, 3);
  ctx.fillStyle = '#c08a57';
  ctx.fillRect(0, L.barTop, v.w, v.h - L.barTop);
  ctx.fillStyle = '#d6a674';
  ctx.fillRect(0, L.barTop, v.w, 4);
  for (const bt of L.bar) {
    const on = v.tool === bt.id;
    const box = on ? { ...bt, y: bt.y - 4 } : bt;
    card(ctx, box, on ? '#ffe27a' : '#fff9ea', on ? '#c77700' : INK, on ? 6 : 3);
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    if (bt.lock) {
      sprite(ctx, bt.icon, cx, cy - bt.h * 0.12, bt.w * 0.6, 0.35);
      sprite(ctx, '🔒', cx - bt.w * 0.25, cy + bt.h * 0.27, bt.w * 0.28);
      label(ctx, String(bt.lock), cx, cy + bt.h * 0.29, bt.w * 0.24, 'center');
      sprite(ctx, '⭐', cx + bt.w * 0.24, cy + bt.h * 0.27, bt.w * 0.26);
    } else {
      sprite(ctx, bt.icon, cx, cy, bt.w * 0.6);
    }
  }

  if (v.hand) {
    const bob = Math.sin(s.time * 6) * 6;
    // Buttons are pointed at from above so the hand never covers them.
    if (v.hand.down) sprite(ctx, '👇', v.hand.x, v.hand.y - 36 + bob, 52 * Math.max(1, v.u));
    else sprite(ctx, '👆', v.hand.x, v.hand.y + 34 + bob, 52 * Math.max(1, v.u));
  }
}
