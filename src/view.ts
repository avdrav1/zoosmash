// Drawing and screen layout. Reads state, never changes it.

import { T, GATE, BIOMES, SPECIES, FOODS, ITEMS, GOALS, DECOR, SHOPS, GEAR } from './data';
import type { FoodId, ItemId, SpeciesId, DecorId, ShopId, GearId } from './data';
import { hearts, needs, goalProgress, walkable, habitatAt, standAt, decorAt, boosted, bounds, isBaby, nextUnlock, releasable, troubles, hasRanger } from './sim';
import type { State, Habitat, Animal } from './sim';
import { ART, INK } from './art';
import { FACTS } from './facts';

export interface View {
  w: number;
  h: number;
  u: number; // UI scale: 1 at 1024x768
  tile: number; // tile size in CSS pixels
  camX: number;
  camY: number;
  tool: string;
  cat: string | null; // open build-bar tray
  selected: number | null; // habitat id shown in the panel
  journal: boolean; // journal screen open
  page: number; // journal page, when the cards do not fit one screen
  drag: { habId: number; x: number; y: number; ok: boolean } | null;
  hand: { x: number; y: number; down?: boolean } | null; // where the guide hand points
  // Smash effects. These are for show only and are never saved.
  parts: { x: number; y: number; vx: number; vy: number; t: number; c: string; r: number }[];
  shake: number; // seconds of screen shake left
  ball: { x: number; y: number; t: number } | null;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Btn extends Box {
  id: string;
  icon: string;
  lock?: number;
}

export interface Layout {
  bar: Btn[];
  tray: Btn[];
  trayBox: Box | null;
  barTop: number;
  mapTop: number; // bottom edge of the top controls on a phone, else 0
  star: Btn;
  menu: Btn;
  book: Btn;
  sound: Btn;
  zoomIn: Btn;
  zoomOut: Btn;
  goal: Btn;
  skip: Btn | null;
  event: Box | null;
  panel: Box | null; // needs panel for the selected habitat
  nameBtn: Btn | null; // name tag under the panel
  releaseBtn: Btn | null; // sends a grown animal back to the wild
  rangerBtn: Btn | null; // switches the ranger on or off for the selected habitat
  farewell: Box | null; // the ranger's "went to the wild" banner
  news: Box | null; // the "new baby" banner
  journal: {
    box: Box; close: Btn; prev: Btn | null; next: Btn | null; page: number; pages: number;
    cards: (Box & { id: SpeciesId })[];
  } | null;
}

const PATH = '#ecd9a6';
const VISITORS = ['🧒', '👧', '👦', '👩', '👨', '👵'];
const EVENT_ICON = { monkey: '🐒', rain: '☔', trip: '🚌', heat: 'sun' };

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
 * canvas and reused. Icons without drawn art fall back to emoji.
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

function card(ctx: CanvasRenderingContext2D, b: Box, fill = '#fff9ea', stroke = INK, lift = 3): void {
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

/** Star counts for tight spots: 950, 1.2k, 15k. */
export const short = (n: number): string =>
  n < 1000 ? String(n) : (n < 10000 && n % 1000 ? (n / 1000).toFixed(1) : String(Math.round(n / 1000))) + 'k';

function setFont(ctx: CanvasRenderingContext2D, size: number, weight = 800): void {
  ctx.font = `${weight} ${Math.round(size)}px ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif`;
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left'): void {
  setFont(ctx, size);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(text, x, y);
}

/** Draws centered, wrapped text and returns nothing; used for journal facts. */
function wrapped(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, size: number): void {
  setFont(ctx, size, 600);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = INK;
  let lineText = '';
  for (const word of text.split(' ')) {
    const next = lineText ? lineText + ' ' + word : word;
    if (lineText && ctx.measureText(next).width > maxW) {
      ctx.fillText(lineText, cx, y);
      y += size * 1.25;
      lineText = word;
    } else {
      lineText = next;
    }
  }
  if (lineText) ctx.fillText(lineText, cx, y);
}

// ---------------------------------------------------------------- layout

const CAT_ICON: Record<string, string> = {
  'cat:hab': 'hab:grass', 'cat:shop': 'stand', 'cat:decor': 'flowers', 'cat:animal': 'paw', 'cat:food': 'cat:food', 'cat:item': 'ball',
};

/** The tray a tool lives in, or null for tools that sit on the bar itself. */
export function catOf(tool: string): string | null {
  const kind = tool.split(':')[0];
  if (kind === 'gear') return 'cat:item'; // weather gear shares the toy tray
  return ['hab', 'shop', 'decor', 'animal', 'food', 'item'].includes(kind) ? 'cat:' + kind : null;
}

function iconOf(tool: string): string {
  const [kind, arg] = tool.split(':');
  if (kind === 'animal') return SPECIES[arg as SpeciesId].icon;
  if (kind === 'food') return FOODS[arg as FoodId].icon;
  if (kind === 'item') return ITEMS[arg as ItemId].icon;
  if (kind === 'gear') return GEAR[arg as GearId].icon;
  if (kind === 'decor') return DECOR[arg as DecorId].icon;
  if (kind === 'shop') return SHOPS[arg as ShopId].icon;
  return tool;
}

/** The choices in a tray, cheapest unlock first. */
function trayOptions(s: State, cat: string): { id: string; icon: string; lock?: number }[] {
  const list = <K extends string>(prefix: string, rec: Record<K, { unlock: number }>, icon: (k: K) => string) =>
    (Object.keys(rec) as K[])
      .sort((p, q) => rec[p].unlock - rec[q].unlock)
      .map(k => ({ id: prefix + k, icon: icon(k), lock: s.stars < rec[k].unlock ? rec[k].unlock : 0 }));
  if (cat === 'cat:hab') return list('hab:', BIOMES, k => 'hab:' + k);
  if (cat === 'cat:decor') return list('decor:', DECOR, k => DECOR[k].icon);
  if (cat === 'cat:shop') return list('shop:', SHOPS, k => SHOPS[k].icon);
  if (cat === 'cat:animal') return list('animal:', SPECIES, k => SPECIES[k].icon);
  if (cat === 'cat:food') return list('food:', FOODS, k => FOODS[k].icon);
  return [...list('item:', ITEMS, k => ITEMS[k].icon), ...list('gear:', GEAR, k => GEAR[k].icon)];
}

export function layout(s: State, v: View): Layout {
  const u = v.u;
  const gap = 6;
  const ids = ['hand', 'cat:hab', 'path', 'cat:shop', 'cat:decor', 'cat:animal', 'cat:food', 'cat:item', 'vet', 'smash'];
  // On a phone held upright the buttons do not fit one row, so the bar wraps onto two.
  const barRows = ids.length * (48 + gap) + gap <= v.w ? 1 : 2;
  const perRow = Math.ceil(ids.length / barRows);
  const size = Math.max(44, Math.min(barRows === 1 ? Math.max(48, 68 * u) : 64, (v.w - gap) / perRow - gap));
  const barH = barRows * (size + gap) + gap;
  const barTop = v.h - barH;
  const barX = (v.w - (perRow * (size + gap) - gap)) / 2;
  const bar = ids.map((id, i) => {
    const mine = catOf(v.tool) === id;
    const icon = id === 'hand' ? '✋' : id === 'vet' ? '👩‍⚕️'
      : CAT_ICON[id] ? (mine ? iconOf(v.tool) : CAT_ICON[id]) : id;
    const b: Btn = {
      id, icon, w: size, h: size,
      x: barX + (i % perRow) * (size + gap), y: barTop + gap + Math.floor(i / perRow) * (size + gap),
    };
    return b;
  });

  let tray: Btn[] = [];
  let trayBox: Box | null = null;
  if (v.cat) {
    // A tray wraps onto a second row when its buttons would get too small.
    const opts = trayOptions(s, v.cat);
    const fitPer = Math.max(1, Math.floor((v.w - 24 + gap) / (56 + gap)));
    const rows = Math.ceil(opts.length / fitPer), per = Math.ceil(opts.length / rows);
    const ts = Math.max(48, Math.min(size, (v.w - 24 - gap) / per - gap));
    const rowW = per * (ts + gap) - gap;
    const x0 = (v.w - rowW) / 2, y0 = barTop - rows * (ts + gap) - 10;
    trayBox = { x: x0 - 10, y: y0 - 8, w: rowW + 20, h: rows * (ts + gap) + 12 };
    tray = opts.map((o, i) => ({ ...o, x: x0 + (i % per) * (ts + gap), y: y0 + Math.floor(i / per) * (ts + gap), w: ts, h: ts }));
  }

  const b48 = Math.max(48, 48 * u);
  const flat = v.h < 560; // a phone on its side
  const narrow = v.w < 600; // a phone held upright
  // The star card grows with the number of digits.
  const digits = Math.max(0, String(s.stars).length - 2) * 15;
  const star: Btn = { id: 'star', icon: '⭐', x: 8, y: 8, w: (narrow ? 96 : Math.max(104, 104 * u)) + (digits > 15 ? digits - 15 : 0) + (nextUnlock(s) ? 34 : 0), h: b48 };
  const gw = narrow ? Math.min(190, v.w - star.w - 24) : Math.max(190, 190 * u);
  const goal: Btn = { id: 'goal', icon: '', x: v.w - gw - 8, y: 8, w: gw, h: b48 + 12 };
  const skip: Btn | null = s.goal < GOALS.length
    ? { id: 'skip', icon: '⏭️', x: goal.x + goal.w - b48 - 6, y: goal.y + 6, w: b48, h: b48 }
    : null;
  // Menu, journal, sound, and zoom. Journal, sound, and zoom are a 2 x 2 block under the stars on a big screen,
  // one row beside the stars on a short screen, one row of their own on a narrow one.
  const row2 = narrow && !flat;
  const row2Y = goal.y + goal.h + 8;
  // On a phone the five are a little smaller and closer, to leave room beside them.
  const sg = flat || narrow ? 6 : 8;
  const sb = flat ? Math.max(36, Math.min(44, (goal.x - (star.x + star.w + 8) - 4 * sg - 8) / 5)) : narrow ? 44 : b48;
  const [menu, book, sound, zoomIn, zoomOut] = ['menu', 'book', 'sound', 'zoomIn', 'zoomOut'].map((id, i): Btn => {
    const icon = id === 'sound' ? (s.muted ? 'mute' : 'sound') : id;
    if (flat) return { id, icon, x: star.x + star.w + 8 + i * (sb + sg), y: 8, w: sb, h: sb };
    if (narrow) return { id, icon, x: 8 + i * (sb + sg), y: row2Y, w: sb, h: sb };
    // On a big screen the menu sits beside the stars, and the other four keep
    // their 2 x 2 block under them, with the two zoom buttons side by side.
    if (id === 'menu') return { id, icon, x: star.x + star.w + 8, y: star.y, w: b48, h: b48 };
    const k = i - 1;
    return { id, icon, x: 8 + (k % 2) * (b48 + 8), y: star.y + star.h + 8 + Math.floor(k / 2) * (b48 + 8), w: b48, h: b48 };
  });
  const event: Box | null = !s.event ? null
    : row2 ? { x: zoomOut.x + sb + 8, y: row2Y, w: v.w - (zoomOut.x + sb + 16), h: sb }
      : { x: goal.x, y: goal.y + goal.h + 10, w: goal.w, h: 44 };
  // Where the map can show without sitting under the top controls.
  const mapTop = row2 ? row2Y + b48 + 8 : flat ? star.y + star.h + 8 : 0;

  // The habitat panel: top center on a wide screen, below the other controls
  // on an upright phone, and in one row with its name tag on a phone on its
  // side, so the habitat itself stays in view.
  const pu = Math.max(1, u);
  const pw = Math.min(330 * pu, v.w - 16);
  let panel: Box | null = null, nameBtn: Btn | null = null, releaseBtn: Btn | null = null, rangerBtn: Btn | null = null;
  const panelY = flat ? mapTop : v.w >= 900 ? 8 : mapTop || row2Y;
  const sel = v.journal ? undefined : s.habitats.find(h => h.id === v.selected);
  if (sel) {
    if (flat) {
      panel = { x: 8, y: panelY, w: pw, h: 64 * pu };
      nameBtn = { id: 'name', icon: 'pencil', x: panel.x + pw + 8, y: panelY + 8, w: Math.max(150, Math.min(300, goal.x - (panel.x + pw + 16))), h: 48 };
    } else {
      panel = { x: (v.w - pw) / 2, y: panelY, w: pw, h: 64 * pu };
      nameBtn = { id: 'name', icon: 'pencil', x: panel.x, y: panel.y + panel.h + 8, w: pw, h: Math.max(48, 46 * pu) };
    }
    // The release button and the ranger's switch share the name tag's row. On a
    // phone on its side that row has no room, so they sit under the panel instead.
    const extra: Btn[] = [];
    if (releasable(s, sel)) extra.push(releaseBtn = { id: 'release', icon: 'dove', x: 0, y: 0, w: 0, h: 0 });
    if (hasRanger(s)) extra.push(rangerBtn = { id: 'ranger', icon: 'ranger', x: 0, y: 0, w: 0, h: 0 });
    const rw = Math.max(56, nameBtn.h + 8);
    if (flat) {
      extra.forEach((b, i) => Object.assign(b, { x: panel!.x + i * (rw + 8), y: panel!.y + panel!.h + 6, w: rw, h: 48 }));
    } else {
      nameBtn.w -= extra.length * (rw + 8);
      extra.forEach((b, i) => Object.assign(b, { x: nameBtn!.x + nameBtn!.w + 8 + i * (rw + 8), y: nameBtn!.y, w: rw, h: nameBtn!.h }));
    }
  }
  // The "new baby" banner sits just below whatever is at the top center.
  const nw = Math.min(310, v.w - 16);
  const newsY = (panel && nameBtn ? Math.max(panel.y + panel.h, nameBtn.y + nameBtn.h) : panelY - 8) + 8;
  const news: Box | null = s.news && !v.journal ? { x: (v.w - nw) / 2, y: newsY, w: nw, h: 50 } : null;
  // The ranger's banner takes the same spot, or the one below if a baby has just arrived.
  const farewell: Box | null = s.farewell && !v.journal ? { x: (v.w - nw) / 2, y: newsY + (news ? 58 : 0), w: nw, h: 44 } : null;

  let journal: Layout['journal'] = null;
  if (v.journal) {
    const bw = Math.min(v.w - 16, 980), bh = Math.min(v.h - 16, 720);
    const box = { x: (v.w - bw) / 2, y: (v.h - bh) / 2, w: bw, h: bh };
    const pad = 12, head = 68;
    const all = (Object.keys(SPECIES) as SpeciesId[]).sort((p, q) => SPECIES[p].unlock - SPECIES[q].unlock);
    // Cards never get narrower than 140 or shorter than 190, so facts stay readable.
    const cols = Math.max(1, Math.min(6, Math.floor((bw - pad) / (140 + pad))));
    const rowsFor = (foot: number) => Math.max(1, Math.floor((bh - head - foot - pad) / (190 + pad)));
    const foot = cols * rowsFor(0) >= all.length ? 0 : 62;
    const rows = Math.min(rowsFor(foot), Math.ceil(all.length / cols));
    const per = cols * rows, pages = Math.ceil(all.length / per);
    const page = Math.min(pages - 1, Math.max(0, v.page));
    const cw = (bw - pad * (cols + 1)) / cols, ch = (bh - head - foot - pad * (rows + 1)) / rows;
    const fy = box.y + bh - foot + 2;
    journal = {
      box, page, pages,
      close: { id: 'close', icon: '❌', x: box.x + bw - 62, y: box.y + 8, w: 54, h: 54 },
      prev: foot ? { id: 'prev', icon: 'prev', x: box.x + bw / 2 - 110, y: fy, w: 54, h: 50 } : null,
      next: foot ? { id: 'next', icon: 'next', x: box.x + bw / 2 + 56, y: fy, w: 54, h: 50 } : null,
      cards: all.slice(page * per, page * per + per).map((id, i) => ({
        id, x: box.x + pad + (i % cols) * (cw + pad), y: box.y + head + pad + Math.floor(i / cols) * (ch + pad), w: cw, h: ch,
      })),
    };
  }
  return { bar, tray, trayBox, barTop, mapTop, star, menu, book, sound, zoomIn, zoomOut, goal, skip, event, panel, nameBtn, releaseBtn, rangerBtn, farewell, news, journal };
}

// ------------------------------------------------------------------ draw

/**
 * Where an animal is standing right now, as an offset in tiles from its
 * habitat's top-left tile center. Drawing and tapping both use this, so a tap
 * lands on the animal the player sees.
 */
export function animalSpot(s: State, h: Habitat, a: Animal, i: number): {
  x: number; y: number; hop: number; flip: boolean; kind: 'dead' | 'sick' | 'hide' | 'walk';
} {
  if (a.status === 'dead') return { x: 0.75 + i * 0.7, y: 2.1, hop: 0, flip: false, kind: 'dead' };
  if (a.status === 'sick') return { x: 0.75 + i * 0.7, y: 2.1, hop: 0, flip: false, kind: 'sick' };
  if (hearts(h, a) === 0) return { x: 2.35 - i * 0.2, y: 0.3 + i * 0.1, hop: 0, flip: false, kind: 'hide' };
  const ph = s.time * 0.25 + a.id * 2.1;
  return {
    x: 0.7 + 1.6 * (0.5 + 0.5 * Math.sin(ph)),
    y: 0.95 + 1.4 * (0.5 + 0.5 * Math.sin(s.time * 0.19 + a.id * 1.3 + 1)),
    hop: Math.abs(Math.sin(s.time * 3 + a.id)) * 0.05,
    flip: Math.cos(ph) < 0,
    kind: 'walk',
  };
}

/** The named animal nearest a point in a habitat, if the point is on it or its name tag. */
export function animalAt(s: State, h: Habitat, x: number, y: number): Animal | undefined {
  let best: Animal | undefined, bestD = 0.62;
  h.animals.forEach((a, i) => {
    if (a.egg != null) return;
    const p = animalSpot(s, h, a, i);
    // The tag hangs below the animal, so the target reaches a little lower than it does higher.
    const d = Math.hypot(x - (h.x + p.x), (y - (h.y + p.y + 0.15)) * 0.8);
    if (d < bestD) {
      best = a;
      bestD = d;
    }
  });
  return best;
}

/**
 * The name sign on a habitat's front fence. Drawn in its own pass, after every habitat,
 * so a neighbour's ground and fence never cover it.
 */
function drawSign(ctx: CanvasRenderingContext2D, v: View, h: Habitat, ghost = false): void {
  if (!h.name) return;
  const t = v.tile;
  const hx = ghost && v.drag ? v.drag.x : h.x;
  const hy = ghost && v.drag ? v.drag.y : h.y;
  const x = v.camX + hx * t, y = v.camY + hy * t, w = T.habSize * t;
  setFont(ctx, t * 0.27);
  const sw = Math.min(w - t * 0.7, ctx.measureText(h.name).width + t * 0.5), sh = t * 0.44;
  // It sits just inside the front fence, clear of the hearts of a habitat below.
  const sx = x + (w - sw) / 2, sy = y + w - sh * 0.95;
  rr(ctx, sx, sy + 3, sw, sh, sh * 0.3);
  ctx.fillStyle = 'rgba(60,40,20,0.35)';
  ctx.fill();
  rr(ctx, sx, sy, sw, sh, sh * 0.3);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(h.name, x + w / 2, sy + sh / 2 + 1, sw - t * 0.24);
}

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
  ctx.fillStyle = h.biome === 'water' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.2)';
  for (let i = 0; i < 4; i++) {
    const px = x + w * (0.15 + 0.007 * hash(h.id + i, i * 7));
    const py = y + w * (0.2 + 0.0065 * hash(i * 13, h.id + i)) + (h.biome === 'water' ? Math.sin(s.time * 1.5 + i) * t * 0.05 : 0);
    ctx.beginPath();
    ctx.ellipse(px, py, t * 0.55, t * (h.biome === 'water' ? 0.08 : 0.2), 0, 0, Math.PI * 2);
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
  // The water trough sits just above the bowl. A drop blinks over a dry one.
  const [wx, wy] = at(0.05, 2.1);
  sprite(ctx, h.water > 0 ? 'trough' : 'troughDry', wx, wy + t * 0.06, t * 0.62);
  if (h.water <= 0 && h.animals.length && Math.floor(s.time * 2) % 2 === 0) {
    sprite(ctx, '💧', wx - t * 0.08, wy - t * 0.28, t * 0.34);
    sprite(ctx, '❗', wx + t * 0.16, wy - t * 0.3, t * 0.34);
  }
  // Weather gear: a rain cover beside the shelter, a sprinkler on the left fence.
  if (h.gear.includes('cover')) sprite(ctx, 'cover', ...at(2.62, 0.3), t * 0.72);
  if (h.gear.includes('sprinkler')) {
    const [gx, gy] = at(0.05, 1.15);
    const on = s.event?.kind === 'heat';
    sprite(ctx, 'sprinkler', gx, gy, t * (on ? 0.62 + Math.sin(s.time * 10) * 0.03 : 0.58));
    if (on) for (let i = 0; i < 3; i++) {
      const ph = (s.time * 1.3 + i / 3) % 1;
      sprite(ctx, '💧', gx + t * (0.3 + ph * 1.5), gy - t * (0.3 + Math.sin(ph * Math.PI) * 0.5) + t * ph * 0.9, t * 0.18, 1 - ph);
    }
  }
  h.items.forEach((it, i) => {
    const [ix, iy] = at(i ? 0.1 : 2.9, i ? 0.1 : 2.85);
    shadow(ctx, ix, iy + t * 0.34, t * 0.34);
    sprite(ctx, ITEMS[it].icon, ix, iy, t * 0.85);
  });
  for (const p of h.poops) sprite(ctx, '💩', ...at(p.x, p.y), t * 0.42);

  // Animals. Babies are drawn smaller; eggs wait in nests along the side.
  // Names show for babies always, and for every animal while its habitat is
  // selected, as tags the player can tap to rename.
  const picked = v.selected === h.id;
  const tags: [string, number, number][] = [];
  let nests = 0;
  h.animals.forEach((a, i) => {
    const icon = SPECIES[a.species].icon;
    const young = isBaby(s, a);
    const k = young ? 0.6 : 1;
    if (a.egg != null) {
      const [ex, ey] = at(3.02, 1.25 + nests++ * 0.5);
      sprite(ctx, 'nest', ex, ey + t * 0.08, t * 0.46);
      // An egg wobbles when it is about to hatch.
      sprite(ctx, '🥚', ex, ey - t * 0.06, t * 0.28, 1, a.egg < 15 ? Math.sin(s.time * 14) * 0.25 : 0);
      return;
    }
    const spot = animalSpot(s, h, a, i);
    const [ax, ay0] = at(spot.x, spot.y);
    const ay = ay0 - spot.hop * t;
    let tagY = ay0 + t * 0.34; // where the name tag goes
    if (spot.kind === 'dead') {
      sprite(ctx, icon, ax, ay + t * 0.15, t * 0.8 * k, 0.6, Math.PI / 2);
      sprite(ctx, '😇', ax, ay - t * 0.45, t * 0.42);
      tagY = ay0 + t * 0.46;
    } else if (spot.kind === 'sick') {
      shadow(ctx, ax, ay + t * 0.36, t * 0.3 * k);
      sprite(ctx, icon, ax, ay, t * 0.8 * k);
      sprite(ctx, '🤢', ax + t * 0.36, ay - t * 0.42, t * 0.36);
      tagY = ay0 + t * 0.46;
    } else if (spot.kind === 'hide') {
      sprite(ctx, icon, ax, ay, t * 0.55 * k, 0.5); // hiding by the shelter
      if (a.muddy) sprite(ctx, 'mud', ax, ay, t * 0.5 * k);
      tagY = ay0 + t * 0.3;
    } else {
      shadow(ctx, ax, ay0 + t * 0.36 * k, t * 0.3 * k);
      if (a.rare) {
        // A golden animal glows.
        ctx.fillStyle = 'rgba(255,210,63,0.55)';
        ctx.beginPath();
        ctx.arc(ax, ay, t * 0.42 * k, 0, Math.PI * 2);
        ctx.fill();
      }
      sprite(ctx, icon, ax, ay, t * 0.88 * k, 1, 0, spot.flip);
      if (a.rare) sprite(ctx, '✨', ax + t * 0.32 * k, ay - t * 0.34 * k, t * 0.3);
      if (a.muddy) sprite(ctx, 'mud', ax, ay + t * 0.05, t * 0.78 * k);
      tagY = ay0 + t * (young ? 0.34 : 0.5);
      if ((a.want ?? 0) > 0) {
        // A baby asking for care.
        const bx = ax + t * 0.28, by = ay - t * 0.42;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, t * 0.24 + Math.sin(s.time * 6) * t * 0.015, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        sprite(ctx, 'bottle', bx, by, t * 0.3);
      }
    }
    if (a.muddy && a.status === 'ok') {
      if ((a.scrub ?? 0) > 0) {
        // Suds build up as the wash goes on.
        sprite(ctx, 'bubbles', ax, ay, t * (0.4 + 0.5 * (a.scrub ?? 0)), 0.9);
      } else {
        // A sponge in a bubble asks for a wash.
        const bx = ax - t * 0.3, by = ay - t * 0.42;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, t * 0.22 + Math.sin(s.time * 6 + a.id) * t * 0.015, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        sprite(ctx, 'sponge', bx, by, t * 0.26);
      }
    }
    if (a.name && (picked || young)) tags.push([a.name, ax, tagY]);
  });
  // Name tags go on last, so one animal never hides another's name.
  for (const [name, ax, tagY] of tags) {
    setFont(ctx, t * (picked ? 0.19 : 0.17));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (picked) {
      // A pill behind the name marks it as something to tap.
      const tw = ctx.measureText(name).width + t * 0.2, th = t * 0.27;
      rr(ctx, ax - tw / 2, tagY - th / 2, tw, th, th / 2);
      ctx.fillStyle = '#fff9ea';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeText(name, ax, tagY);
    }
    ctx.fillStyle = INK;
    ctx.fillText(name, ax, tagY + 0.5);
  }

  // Hearts along the top edge.
  if (h.animals.length) {
    const n = Math.max(...h.animals.map(a => hearts(h, a)));
    for (let i = 0; i < 3; i++) sprite(ctx, '❤️', x + w / 2 + (i - 1) * t * 0.4, y + t * 0.34, t * 0.32, i < n ? 1 : 0.25);
    // The family meter fills while two grown animals are both fully happy.
    const wait = SPECIES[h.animals[0].species].wait;
    if (h.loveT > 0) {
      const mw = t * 1.1, mx = x + w / 2 - mw / 2 + t * 0.12, my = y + t * 0.58;
      rr(ctx, mx, my, mw, t * 0.1, t * 0.05);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      rr(ctx, mx, my, Math.max(t * 0.1, mw * Math.min(1, h.loveT / wait)), t * 0.1, t * 0.05);
      ctx.fillStyle = '#ff7eb6';
      ctx.fill();
      sprite(ctx, '💕', mx - t * 0.16, my + t * 0.05, t * 0.24);
    }
    // Too many animals, or too hot: a blinking warning beside the hearts.
    const tr = troubles(h);
    if (Math.floor(s.time * 2) % 2 === 0) {
      if (tr.crowded) sprite(ctx, 'crowd', x + w / 2 - t * 0.9, y + t * 0.32, t * 0.4);
      if (tr.hot) sprite(ctx, 'sun', x + w / 2 - t * (tr.crowded ? 1.3 : 0.9), y + t * 0.32, t * 0.36);
    }
    // A small dove on the fence marks a habitat where the ranger is switched on.
    if (h.ranger) sprite(ctx, 'dove', x + w - t * 0.28, y + t * 1.1, t * 0.34);
    // A sparkle shows that a decoration nearby is adding to this habitat's wows.
    if (boosted(s, h)) sprite(ctx, '✨', x + w / 2 + t * 0.85, y + t * 0.32, t * 0.36);
  }

  // Cracks from the wrecking ball.
  if (h.hits > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2, t * 0.05);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < h.hits * 3; i++) {
      const a = i * 2.1 + h.id;
      let px = x + w / 2 + Math.cos(a) * t * 0.3, py = y + w / 2 + Math.sin(a) * t * 0.3;
      ctx.moveTo(px, py);
      for (let k = 1; k <= 3; k++) {
        px += Math.cos(a + (k % 2 ? 0.5 : -0.5)) * t * 0.42;
        py += Math.sin(a + (k % 2 ? 0.5 : -0.5)) * t * 0.42;
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
  }
}

function drawPanel(ctx: CanvasRenderingContext2D, v: View, L: Layout, h: Habitat): void {
  if (!L.panel) return;
  const u = Math.max(1, v.u);
  const { x, y, w, h: ht } = L.panel;
  card(ctx, L.panel);
  const cy = y + ht / 2;
  const first = h.animals[0];
  if (!first) {
    sprite(ctx, '❔', x + 34 * u, cy, 30 * u);
    sprite(ctx, 'paw', x + 80 * u, cy, 28 * u, 0.5);
    return;
  }
  const sp = SPECIES[first.species];
  sprite(ctx, sp.icon, x + 32 * u, cy, 36 * u);
  const n = Math.max(...h.animals.map(a => hearts(h, a)));
  // Troubles that cost a heart show as small pictures under the hearts.
  const tr = troubles(h);
  const bad = [tr.thirsty && '💧', tr.crowded && 'crowd', tr.hot && 'sun', tr.muddy && 'mud'].filter(Boolean) as string[];
  const hy = cy - (bad.length ? 9 * u : 0);
  for (let i = 0; i < 3; i++) sprite(ctx, '❤️', x + (70 + i * 22) * u, hy, 18 * u, i < n ? 1 : 0.22);
  bad.forEach((icon, i) => sprite(ctx, icon, x + (92 + (i - (bad.length - 1) / 2) * 21) * u, cy + 14 * u, 16 * u));

  const nd = needs(h)!;
  const slots: [boolean, () => void][] = [
    [nd.biome, () => sprite(ctx, 'hab:' + sp.biome, 0, 0, 24 * u)],
    [nd.food, () => sprite(ctx, FOODS[sp.food].icon, 0, 0, 24 * u)],
    [nd.friend, () => {
      if (sp.friend === 'buddy') {
        sprite(ctx, sp.icon, -7 * u, 0, 18 * u);
        sprite(ctx, sp.icon, 7 * u, 0, 18 * u);
      } else {
        sprite(ctx, ITEMS[sp.friend].icon, 0, 0, 24 * u);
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
  const x = b.x + 24 * u;
  if (g.kind === 'hearts') {
    sprite(ctx, SPECIES[g.species].icon, x, cy - 8 * u, 28 * u);
    for (let i = 0; i < g.n; i++) sprite(ctx, '❤️', x + (26 + i * 17) * u, cy - 8 * u, 14 * u, i < p[0] ? 1 : 0.25);
  } else {
    const goalIcon = { wows: '🤩', decor: 'flowers', stand: 'stand', babies: 'bottle', release: 'dove' }[g.kind];
    sprite(ctx, goalIcon, x, cy - 8 * u, 28 * u);
    label(ctx, `${p[0]}/${p[1]}`, x + 22 * u, cy - 8 * u, 17 * u);
  }
  sprite(ctx, '⭐', x - 4 * u, cy + 18 * u, 14 * u);
  label(ctx, '+' + g.stars, x + 8 * u, cy + 18 * u, 14 * u);
  if (L.skip) {
    card(ctx, L.skip, '#fff');
    sprite(ctx, '⏭️', L.skip.x + L.skip.w / 2, L.skip.y + L.skip.h / 2, L.skip.w * 0.5);
  }
}

function drawButton(ctx: CanvasRenderingContext2D, bt: Btn, on: boolean): void {
  const box = on ? { ...bt, y: bt.y - 4 } : bt;
  card(ctx, box, on ? '#ffe27a' : '#fff9ea', on ? '#c77700' : INK, on ? 6 : 3);
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  if (bt.lock) {
    sprite(ctx, bt.icon, cx, cy - bt.h * 0.12, bt.w * 0.55, 0.35);
    // Long prices get a smaller lock and star so the number stays clear.
    const long = short(bt.lock).length >= 4;
    sprite(ctx, '🔒', cx - bt.w * (long ? 0.36 : 0.26), cy + bt.h * 0.27, bt.w * (long ? 0.18 : 0.26));
    label(ctx, short(bt.lock), cx, cy + bt.h * 0.29, bt.w * (long ? 0.2 : 0.24), 'center');
    sprite(ctx, '⭐', cx + bt.w * (long ? 0.36 : 0.29), cy + bt.h * 0.27, bt.w * (long ? 0.18 : 0.24));
  } else {
    sprite(ctx, bt.icon, cx, cy, bt.w * 0.6);
  }
}

function drawJournal(ctx: CanvasRenderingContext2D, s: State, v: View, J: NonNullable<Layout['journal']>): void {
  ctx.fillStyle = 'rgba(40,30,20,0.55)';
  ctx.fillRect(0, 0, v.w, v.h);
  card(ctx, J.box, '#f6e6c8', INK, 6);
  const mid = J.box.x + J.box.w / 2, tight = J.box.w < 420;
  if (!tight) sprite(ctx, 'book', mid - 78, J.box.y + 36, 34);
  label(ctx, 'Journal', mid - (tight ? 62 : 50), J.box.y + 37, tight ? 24 : 28);
  label(ctx, `${s.journal.length}/${Object.keys(SPECIES).length}`, mid + (tight ? 38 : 70), J.box.y + 38, 18);
  if (J.prev && J.next) {
    for (const [bt, live] of [[J.prev, J.page > 0], [J.next, J.page < J.pages - 1]] as [Btn, boolean][]) {
      ctx.globalAlpha = live ? 1 : 0.35;
      card(ctx, bt);
      sprite(ctx, bt.icon, bt.x + bt.w / 2, bt.y + bt.h / 2, bt.w * 0.5);
      ctx.globalAlpha = 1;
    }
    label(ctx, `${J.page + 1} / ${J.pages}`, mid, J.prev.y + J.prev.h / 2 + 1, 20, 'center');
  }
  card(ctx, J.close);
  sprite(ctx, '❌', J.close.x + J.close.w / 2, J.close.y + J.close.h / 2, J.close.w * 0.5);

  for (const c of J.cards) {
    const sp = SPECIES[c.id];
    const got = s.journal.includes(c.id);
    card(ctx, c, got ? '#fffdf5' : '#eadbbd', INK, 3);
    const cx = c.x + c.w / 2;
    const art = Math.min(c.w * 0.55, c.h * 0.36);
    // Three more marks to earn for each animal: a baby, a release, a golden one.
    const marks: [string, boolean][] = [['bottle', s.babies.includes(c.id)], ['dove', s.released.includes(c.id)], ['gem', s.rares.includes(c.id)]];
    marks.forEach(([icon, earned], i) => sprite(ctx, icon, c.x + c.w - 16 - i * 21, c.y + 17, 17, earned ? 1 : 0.16));
    if (got) {
      sprite(ctx, '⭐', c.x + 20, c.y + 20, 20);
      sprite(ctx, sp.icon, cx, c.y + c.h * 0.25, art);
      label(ctx, sp.name, cx, c.y + c.h * 0.55, Math.max(15, Math.min(22, c.w * 0.1)), 'center');
      wrapped(ctx, FACTS[c.id], cx, c.y + c.h * 0.63, c.w - 22, Math.max(12, Math.min(16, c.w * 0.07)));
    } else {
      sprite(ctx, sp.icon, cx, c.y + c.h * 0.3, art, 0.16);
      sprite(ctx, '❔', cx, c.y + c.h * 0.3, art * 0.5);
      if (s.stars < sp.unlock) {
        const wide = short(sp.unlock).length >= 3 ? 12 : 0; // room for long prices
        sprite(ctx, '🔒', cx - 24 - wide, c.y + c.h * 0.68, 22);
        label(ctx, short(sp.unlock), cx + 1, c.y + c.h * 0.69, 19, 'center');
        sprite(ctx, '⭐', cx + 28 + wide, c.y + c.h * 0.68, 22);
      } else {
        for (let i = 0; i < 3; i++) sprite(ctx, '❤️', cx + (i - 1) * 26, c.y + c.h * 0.68, 22, 0.3);
      }
    }
  }
}

/** Sprites are cached at a few tile sizes; the world is scaled down from the next one up. */
const cacheTile = (tile: number): number => Math.min(128, Math.max(32, Math.ceil(tile / 16) * 16));

export function draw(ctx: CanvasRenderingContext2D, s: State, v: View, L: Layout): void {
  // Zoom: the world is drawn at a cached tile size and scaled by k to the real one,
  // so zooming is smooth and never re-renders the art.
  const t = cacheTile(v.tile), k = v.tile / t;
  const ox = v.camX / k, oy = v.camY / k, b = bounds(s);
  const W = v.w / k, H = v.h / k;
  const wv: View = { ...v, tile: t, camX: ox, camY: oy };
  ctx.fillStyle = '#7fb46a';
  ctx.fillRect(-20, -20, v.w + 40, v.h + 40);

  // The world shakes for a moment after a smash; the interface stays still.
  ctx.save();
  if (v.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * Math.min(1, v.shake * 4), (Math.random() - 0.5) * 14 * Math.min(1, v.shake * 4));
  ctx.scale(k, k);

  // Only tiles on screen are drawn.
  const vx0 = Math.max(b.x0, Math.floor(-ox / t) - 1), vx1 = Math.min(b.x1, Math.ceil((W - ox) / t) + 1);
  const vy0 = Math.max(b.y0, Math.floor(-oy / t) - 1), vy1 = Math.min(b.y1, Math.ceil((H - oy) / t) + 1);

  // Checkered lawn with scattered tufts and flowers on empty tiles.
  for (let ty = vy0; ty <= vy1; ty++) {
    for (let tx = vx0; tx <= vx1; tx++) {
      ctx.fillStyle = (tx + ty) % 2 ? '#c4e69d' : '#b8de90';
      ctx.fillRect(ox + tx * t, oy + ty * t, t + 0.5, t + 0.5);
      const k = hash(tx, ty);
      if (k < 16 && !walkable(s, tx, ty) && !standAt(s, tx, ty) && !decorAt(s, tx, ty) && !habitatAt(s, tx, ty))
        sprite(ctx, k < 10 ? 'tuft' : 'flower', ox + (tx + 0.5) * t, oy + (ty + 0.5) * t, t * 0.42);
    }
  }

  // Hedge around the zoo, open at the gate.
  for (let tx = vx0 - 1; tx <= vx1 + 1; tx++) {
    if (tx < b.x0 - 1 || tx > b.x1 + 1) continue;
    sprite(ctx, 'bush', ox + (tx + 0.5) * t, oy + (b.y0 - 0.5) * t, t);
    if (tx !== GATE.x) sprite(ctx, 'bush', ox + (tx + 0.5) * t, oy + (b.y1 + 1.5) * t, t);
  }
  for (let ty = vy0; ty <= vy1; ty++) {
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
  if (s.event?.kind === 'trip') sprite(ctx, '🚌', ox + (GATE.x - 1.2) * t, oy + (GATE.y + 0.45) * t, t * 1.1);

  for (const st of s.stands) {
    const cx = ox + (st.x + 0.5) * t, cy = oy + (st.y + 0.5) * t;
    const shop = SHOPS[st.kind];
    // A ride bounces a little while a visitor is on it.
    const inUse = shop.need === 'fun' && s.visitors.some(p => p.mode === 'drink' && p.target === st.id);
    shadow(ctx, cx, cy + t * 0.4, t * 0.4);
    sprite(ctx, shop.icon, cx, cy - (inUse ? Math.abs(Math.sin(s.time * 7)) * t * 0.06 : 0), t * (shop.need === 'fun' ? 0.92 : 0.85));
  }

  for (const d of s.decor) {
    const cx = ox + (d.x + 0.5) * t, cy = oy + (d.y + 0.5) * t;
    shadow(ctx, cx, cy + t * 0.38, t * 0.34);
    sprite(ctx, DECOR[d.kind].icon, cx, cy, t * 0.82);
  }

  for (const h of s.habitats) if (!v.drag || v.drag.habId !== h.id) drawHabitat(ctx, s, wv, h);
  for (const h of s.habitats) if (!v.drag || v.drag.habId !== h.id) drawSign(ctx, wv, h);

  // Visitors with thought bubbles.
  const bubble = (px: number, py: number, icon: string): void => {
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
    sprite(ctx, icon, bx, by, t * 0.4);
  };
  for (const p of s.visitors) {
    const px = ox + (p.x + 0.5) * t, py = oy + (p.y + 0.5) * t;
    const bob = p.mode === 'walk' ? Math.abs(Math.sin(s.time * 8 + p.id)) * t * 0.06 : 0;
    shadow(ctx, px, py + t * 0.29, t * 0.18);
    sprite(ctx, VISITORS[p.id % VISITORS.length], px, py - bob, t * 0.62);
    if (p.bubble) bubble(px, py, p.bubble);
  }

  for (const vt of s.vets) {
    const px = ox + (vt.x + 0.5) * t, py = oy + (vt.y + 0.5) * t;
    shadow(ctx, px, py + t * 0.33, t * 0.2);
    sprite(ctx, '👩‍⚕️', px, py, t * 0.72);
    if (vt.animalId != null) sprite(ctx, '💊', px + t * 0.4, py - t * 0.4 - Math.abs(Math.sin(s.time * 5)) * t * 0.1, t * 0.34);
  }

  // Zookeepers: scoopers carry a broom, feeders a bucket, groomers a sponge.
  for (const kp of s.staff) {
    const px = ox + (kp.x + 0.5) * t, py = oy + (kp.y + 0.5) * t;
    const bob = kp.habId !== 0 ? Math.abs(Math.sin(s.time * 8 + kp.x)) * t * 0.05 : 0;
    shadow(ctx, px, py + t * 0.33, t * 0.2);
    sprite(ctx, { scoop: 'keeper', feed: 'feeder', wash: 'groomer', ranger: 'ranger' }[kp.role], px, py - bob, t * 0.72);
  }

  // The escaped monkey.
  if (s.event?.kind === 'monkey') {
    const e = s.event;
    const px = ox + (e.x + 0.5) * t, py = oy + (e.y + 0.5) * t;
    const hop = Math.abs(Math.sin(s.time * 9)) * t * 0.14;
    shadow(ctx, px, py + t * 0.36, t * 0.26);
    sprite(ctx, '🐒', px, py - hop, t * 0.8, 1, 0, e.tx < e.x);
    bubble(px, py - hop, '❗');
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
      drawHabitat(ctx, s, wv, h, true);
      drawSign(ctx, wv, h, true);
      ctx.globalAlpha = 1;
      ctx.fillStyle = v.drag.ok ? 'rgba(46,158,68,0.25)' : 'rgba(217,83,79,0.4)';
      ctx.fillRect(ox + v.drag.x * t, oy + v.drag.y * t, T.habSize * t, T.habSize * t);
    }
  }

  // Smash effects: flying debris and the ball itself.
  for (const p of v.parts) {
    ctx.globalAlpha = Math.min(1, p.t * 3);
    ctx.fillStyle = p.c;
    ctx.fillRect(ox + (p.x + 0.5 - p.r) * t, oy + (p.y + 0.5 - p.r) * t, p.r * 2 * t, p.r * 2 * t);
  }
  ctx.globalAlpha = 1;
  if (v.ball) {
    const k = v.ball.t / 0.25; // 1 at impact, 0 when gone
    sprite(ctx, 'smash', ox + (v.ball.x + 0.5) * t, oy + (v.ball.y + 0.5 - (1 - k) * 0.6) * t, t * 1.1, Math.min(1, k * 2));
  }
  ctx.restore();

  // Rain: a cool tint and falling streaks.
  if (s.event?.kind === 'rain') {
    ctx.fillStyle = 'rgba(50,80,140,0.2)';
    ctx.fillRect(0, 0, v.w, L.barTop);
    ctx.strokeStyle = 'rgba(210,230,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const rx = (hash(i, 3) * 0.01 * v.w + s.time * 60) % v.w;
      const ry = (hash(7, i) * 0.01 * L.barTop + s.time * (520 + (i % 5) * 60)) % L.barTop;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
    }
    ctx.stroke();
  }

  // A heat wave: a warm tint.
  if (s.event?.kind === 'heat') {
    ctx.fillStyle = `rgba(255,150,40,${0.1 + Math.sin(s.time * 2) * 0.03})`;
    ctx.fillRect(0, 0, v.w, L.barTop);
  }

  // ---- interface
  card(ctx, L.star);
  sprite(ctx, '⭐', L.star.x + L.star.h / 2, L.star.y + L.star.h / 2, L.star.h * 0.62);
  label(ctx, String(s.stars), L.star.x + L.star.h, L.star.y + L.star.h / 2 + 1, L.star.h * 0.52);
  // What opens next, with a bar that fills as the stars come in.
  const nx = nextUnlock(s);
  if (nx) {
    const sb = L.star;
    sprite(ctx, nx.icon, sb.x + sb.w - 24, sb.y + sb.h / 2 - 3, 24, 0.9);
    sprite(ctx, '🔒', sb.x + sb.w - 13, sb.y + sb.h / 2 + 7, 13);
    const bw = sb.w - 20, frac = Math.min(1, Math.max(0, (s.stars - nx.from) / Math.max(1, nx.at - nx.from)));
    rr(ctx, sb.x + 10, sb.y + sb.h - 8, bw, 4, 2);
    ctx.fillStyle = '#e6d6b4';
    ctx.fill();
    rr(ctx, sb.x + 10, sb.y + sb.h - 8, Math.max(4, bw * frac), 4, 2);
    ctx.fillStyle = '#ffb000';
    ctx.fill();
  }
  for (const bt of [L.menu, L.book, L.sound, L.zoomIn, L.zoomOut]) {
    card(ctx, bt);
    sprite(ctx, bt.icon, bt.x + bt.w / 2, bt.y + bt.h / 2, bt.w * 0.55);
  }

  drawGoal(ctx, s, v, L);

  if (L.event && s.event) {
    const e = s.event, eb = L.event;
    card(ctx, eb, '#e8f3ff');
    sprite(ctx, EVENT_ICON[e.kind], eb.x + 26, eb.y + eb.h / 2, 30);
    rr(ctx, eb.x + 52, eb.y + eb.h / 2 - 6, eb.w - 66, 12, 6);
    ctx.fillStyle = '#c9d6e6';
    ctx.fill();
    rr(ctx, eb.x + 52, eb.y + eb.h / 2 - 6, Math.max(12, (eb.w - 66) * (e.left / e.total)), 12, 6);
    ctx.fillStyle = '#4d8fe0';
    ctx.fill();
  }

  const sel = s.habitats.find(h => h.id === v.selected);
  if (sel) drawPanel(ctx, v, L, sel);
  if (sel && L.releaseBtn) {
    card(ctx, L.releaseBtn, '#eaf6ff');
    sprite(ctx, 'dove', L.releaseBtn.x + L.releaseBtn.w / 2, L.releaseBtn.y + L.releaseBtn.h / 2, L.releaseBtn.h * 0.6);
  }
  if (sel && L.rangerBtn) {
    // Green with a tick when the ranger is on for this habitat; pale and faded when she is off.
    const rb = L.rangerBtn;
    card(ctx, rb, sel.ranger ? '#c9f0b8' : '#fff9ea');
    sprite(ctx, 'ranger', rb.x + rb.w / 2 - 2, rb.y + rb.h / 2, rb.h * 0.62, sel.ranger ? 1 : 0.4);
    if (sel.ranger) sprite(ctx, '✅', rb.x + rb.w - 13, rb.y + rb.h - 12, 18);
  }
  if (L.farewell && s.farewell) {
    const fb = L.farewell, f = s.farewell;
    card(ctx, fb, '#eaf6ff');
    sprite(ctx, 'dove', fb.x + 24, fb.y + fb.h / 2, 26);
    label(ctx, `${f.name || SPECIES[f.species].name} went to the wild`, fb.x + 44, fb.y + fb.h / 2 + 1, 16);
    sprite(ctx, '⭐', fb.x + fb.w - 46, fb.y + fb.h / 2, 18);
    label(ctx, '+' + f.stars, fb.x + fb.w - 34, fb.y + fb.h / 2 + 1, 15);
  }
  if (L.news && s.news) {
    const nh = s.habitats.find(h => h.id === s.news!.habId);
    const na = nh?.animals.find(a => a.id === s.news!.animalId);
    if (na) {
      const sp = SPECIES[na.species], nb = L.news;
      card(ctx, nb, na.rare ? '#fff3b8' : '#ffeef6');
      sprite(ctx, sp.icon, nb.x + 26, nb.y + nb.h / 2, 26);
      if (na.rare) sprite(ctx, '✨', nb.x + 40, nb.y + 14, 16);
      label(ctx, `New ${sp.baby}: ${na.name}`, nb.x + 50, nb.y + nb.h / 2 + 1, 18);
      sprite(ctx, 'pencil', nb.x + nb.w - 24, nb.y + nb.h / 2, 22);
    }
  }
  if (sel && L.nameBtn) {
    const nb = L.nameBtn;
    card(ctx, nb);
    sprite(ctx, 'pencil', nb.x + 28, nb.y + nb.h / 2, 26);
    ctx.globalAlpha = sel.name ? 1 : 0.4;
    label(ctx, sel.name || 'Name', nb.x + nb.w / 2, nb.y + nb.h / 2 + 1, 20, 'center');
    ctx.globalAlpha = 1;
  }

  // Build bar: a wooden shelf of buttons, with a tray above it for the open group.
  if (L.trayBox) {
    card(ctx, L.trayBox, '#e9c99a', INK, 5);
    for (const bt of L.tray) drawButton(ctx, bt, v.tool === bt.id);
  }
  ctx.fillStyle = INK;
  ctx.fillRect(0, L.barTop - 3, v.w, 3);
  ctx.fillStyle = '#c08a57';
  ctx.fillRect(0, L.barTop, v.w, v.h - L.barTop);
  ctx.fillStyle = '#d6a674';
  ctx.fillRect(0, L.barTop, v.w, 4);
  for (const bt of L.bar) {
    const isCat = bt.id.startsWith('cat:');
    drawButton(ctx, bt, isCat ? v.cat === bt.id || catOf(v.tool) === bt.id : v.tool === bt.id);
    if (isCat) {
      // A small notch marks buttons that open a tray.
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(bt.x + bt.w / 2 - 6, bt.y - 1);
      ctx.lineTo(bt.x + bt.w / 2 + 6, bt.y - 1);
      ctx.lineTo(bt.x + bt.w / 2, bt.y - 8);
      ctx.closePath();
      if (v.cat !== bt.id && catOf(v.tool) !== bt.id) ctx.fill();
    }
  }

  if (v.hand && !v.journal) {
    const bob = Math.sin(s.time * 6) * 6;
    // Buttons are pointed at from above so the hand never covers them.
    if (v.hand.down) sprite(ctx, '👇', v.hand.x, v.hand.y - 36 + bob, 52 * Math.max(1, v.u));
    else sprite(ctx, '👆', v.hand.x, v.hand.y + 34 + bob, 52 * Math.max(1, v.u));
  }

  if (L.journal) drawJournal(ctx, s, v, L.journal);
}
