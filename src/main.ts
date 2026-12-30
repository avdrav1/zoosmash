// Entry point: game loop, touch input, saving, and the first-minute guide.

import { T, GATE, SPECIES } from './data';
import type { Biome, FoodId, ItemId, SpeciesId } from './data';
import {
  newState, step, exportSave, importSave, habitatAt, canPlaceHabitat, placeHabitat, moveHabitat,
  setPath, placeStand, addAnimal, setFood, refill, addItem, scoop, callVet, removeAt, skipGoal,
  reachableHabitats, key,
} from './sim';
import type { State } from './sim';
import { draw, layout, setDpr } from './view';
import type { View, Layout } from './view';

const SAVE_KEY = 'zoosmash.save';
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// ------------------------------------------------------------------ saving

function loadGame(): State | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? importSave(raw) : null;
  } catch {
    return null;
  }
}

function saveGame(): void {
  try {
    localStorage.setItem(SAVE_KEY, exportSave(s));
  } catch {
    /* storage can be missing or full; the game still plays */
  }
}

let s: State = loadGame() ?? newState((Date.now() | 0) || 1);

const v: View = {
  w: 0, h: 0, u: 1, tile: 64, camX: 0, camY: 0,
  tool: 'hand', selected: null, drag: null, hand: null, resetArmed: 0,
};

// Keeps the zoo across a page update when the host offers it.
const hot = (window as unknown as { claude?: { hot?: any } }).claude?.hot;
hot?.snapshot?.(() => ({ save: exportSave(s) }));
hot?.ready?.((d: { save?: string } | undefined) => {
  const restored = d?.save ? importSave(d.save) : null;
  if (restored) s = restored;
});

// ------------------------------------------------------------------ screen

function clampCam(L: Layout): void {
  const b = T.start, t = v.tile;
  v.camX = Math.min(v.w / 2 - b.x0 * t, Math.max(v.w / 2 - (b.x1 + 1) * t, v.camX));
  v.camY = Math.min(L.barTop / 2 - b.y0 * t, Math.max(L.barTop / 2 - (b.y1 + 1) * t, v.camY));
}

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  v.w = window.innerWidth;
  v.h = window.innerHeight;
  canvas.width = Math.round(v.w * dpr);
  canvas.height = Math.round(v.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  setDpr(dpr);
  v.u = Math.min(1.6, Math.max(0.6, Math.min(v.w / 1024, v.h / 768)));
  v.tile = Math.max(40, Math.round(64 * v.u));
  const L = layout(s, v), b = T.start, t = v.tile;
  const areaW = (b.x1 - b.x0 + 1) * t, areaH = (b.y1 - b.y0 + 1) * t;
  v.camX = (v.w - areaW) / 2 - b.x0 * t;
  // Center the zoo above the build bar; on short screens keep the gate in view.
  v.camY = areaH <= L.barTop ? (L.barTop - areaH) / 2 - b.y0 * t : L.barTop - 4 - (b.y1 + 1) * t;
}

const tileAt = (x: number, y: number): [number, number] =>
  [Math.floor((x - v.camX) / v.tile), Math.floor((y - v.camY) / v.tile)];
const tileCenter = (tx: number, ty: number) =>
  ({ x: v.camX + (tx + 0.5) * v.tile, y: v.camY + (ty + 0.5) * v.tile });

// ------------------------------------------------------------------- guide

/** Where the pointing hand goes next, worked out from the zoo itself. */
function guide(L: Layout): { x: number; y: number; down?: boolean } | null {
  if (s.guideDone) return null;
  const btn = (id: string) => {
    const b = L.bar.find(b => b.id === id);
    return b ? { x: b.x + b.w / 2, y: b.y, down: true } : null;
  };
  const via = (tool: string, spot: { x: number; y: number; down?: boolean }) => (v.tool === tool ? spot : btn(tool));

  const h = s.habitats[0];
  if (!h) return via('hab:grass', tileCenter(GATE.x + 0.5, T.start.y0 + 3.5));
  const mid = tileCenter(h.x + 1.5, h.y + 1.5);
  const first = h.animals[0];
  if (!first) return via('animal:zebra', mid);
  const sp = SPECIES[first.species];
  if (h.food !== sp.food) return via('food:' + sp.food, mid);
  if (sp.friend === 'buddy') {
    if (h.animals.length < 2) return via('animal:' + first.species, mid);
  } else if (!h.items.includes(sp.friend)) {
    return via('item:' + sp.friend, mid);
  }
  if (!reachableHabitats(s).includes(h)) {
    if (v.tool !== 'path') return btn('path');
    const from = tileCenter(GATE.x, GATE.y - 1);
    const below = h.y + T.habSize <= GATE.y;
    const to = below ? tileCenter(Math.min(h.x + 3, Math.max(h.x, GATE.x)), h.y + T.habSize) : mid;
    const k = (s.time * 0.5) % 1;
    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
  }
  s.guideDone = true;
  return null;
}

// ------------------------------------------------------------------- input

function uiHit(L: Layout, x: number, y: number): string | null {
  const inside = (b: { x: number; y: number; w: number; h: number }) =>
    x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  for (const b of L.bar) if (inside(b)) return 'bar:' + b.id;
  if (y >= L.barTop) return 'bar';
  if (L.skip && inside(L.skip)) return 'skip';
  if (inside(L.goal)) return 'goal';
  if (inside(L.reset)) return 'reset';
  if (inside(L.star)) return 'star';
  return null;
}

function fx(tx: number, ty: number, icon: string): void {
  s.fx.push({ x: tx, y: ty, icon, t: 1.2 });
}

function uiTap(L: Layout, id: string): void {
  if (id === 'skip') {
    skipGoal(s);
  } else if (id === 'reset') {
    if (v.resetArmed > 0) {
      s = newState((Date.now() | 0) || 1);
      v.selected = null;
      v.tool = 'hand';
      v.resetArmed = 0;
      resize();
    } else {
      v.resetArmed = 3; // a second tap within three seconds starts a new zoo
    }
  } else if (id.startsWith('bar:')) {
    const b = L.bar.find(b => 'bar:' + b.id === id);
    if (!b) return;
    if (b.lock) {
      const [tx, ty] = tileAt(b.x + b.w / 2, b.y);
      fx(tx, ty, '🔒');
      return;
    }
    v.tool = v.tool === b.id ? 'hand' : b.id;
    if (v.tool !== 'hand') v.selected = null;
  }
  saveGame();
}

function tapTile(tx: number, ty: number): void {
  const h = habitatAt(s, tx, ty);
  const [kind, arg] = v.tool.split(':');
  let ok = true;
  if (kind === 'hand') {
    if (!h) {
      v.selected = null;
    } else if (scoop(s, h.id, tx - h.x, ty - h.y)) {
      fx(tx, ty, '✨');
    } else if (tx === h.x && ty === h.y + 3 && refill(s, h.id)) {
      fx(tx, ty, '💕');
    } else {
      v.selected = v.selected === h.id ? null : h.id;
    }
  } else if (kind === 'hab') {
    // Center the habitat on the tap, then nudge it inside the zoo.
    const b = T.start, n = T.habSize;
    const px = Math.min(b.x1 - n + 1, Math.max(b.x0, tx - 1));
    const py = Math.min(b.y1 - n + 1, Math.max(b.y0, ty - 1));
    const id = placeHabitat(s, px, py, arg as Biome);
    ok = id > 0;
    if (ok) v.tool = 'hand';
  } else if (kind === 'stand') {
    ok = placeStand(s, tx, ty);
    if (ok) v.tool = 'hand';
  } else if (kind === 'animal') {
    ok = !!h && addAnimal(s, h.id, arg as SpeciesId);
    if (ok) fx(tx, ty, '💕');
  } else if (kind === 'food') {
    ok = !!h && setFood(s, h.id, arg as FoodId);
  } else if (kind === 'item') {
    ok = !!h && addItem(s, h.id, arg as ItemId);
  } else if (kind === 'vet') {
    ok = !!h && callVet(s, h.id);
  }
  if (!ok) fx(tx, ty, '🚫');
  saveGame();
}

interface Ptr {
  id: number;
  sx: number;
  sy: number;
  camX: number;
  camY: number;
  moved: boolean;
  ui: string | null;
  habId: number;
  offX: number;
  offY: number;
  lastX: number;
  lastY: number;
}
let ptr: Ptr | null = null;

const pos = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

/** Lays path along a line of tiles so a fast drag leaves no gaps. */
function paintTo(tx: number, ty: number): void {
  if (!ptr) return;
  let { lastX: x, lastY: y } = ptr;
  for (let guard = 0; guard < 80 && (x !== tx || y !== ty); guard++) {
    if (x !== tx) x += Math.sign(tx - x);
    else y += Math.sign(ty - y);
    setPath(s, x, y);
  }
  ptr.lastX = tx;
  ptr.lastY = ty;
}

canvas.addEventListener('pointerdown', e => {
  if (ptr) return;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* not supported everywhere */
  }
  const p = pos(e), L = layout(s, v), [tx, ty] = tileAt(p.x, p.y);
  ptr = {
    id: e.pointerId, sx: p.x, sy: p.y, camX: v.camX, camY: v.camY, moved: false,
    ui: uiHit(L, p.x, p.y), habId: 0, offX: 0, offY: 0, lastX: tx, lastY: ty,
  };
  if (ptr.ui) return;
  if (v.tool === 'path') {
    setPath(s, tx, ty);
  } else if (v.tool === 'remove') {
    if (!removeAt(s, tx, ty)) fx(tx, ty, '🚫');
  } else if (v.tool === 'hand') {
    const h = habitatAt(s, tx, ty);
    if (h) {
      ptr.habId = h.id;
      ptr.offX = tx - h.x;
      ptr.offY = ty - h.y;
    }
  }
});

canvas.addEventListener('pointermove', e => {
  if (!ptr || e.pointerId !== ptr.id || ptr.ui) return;
  const p = pos(e), [tx, ty] = tileAt(p.x, p.y);
  if (Math.hypot(p.x - ptr.sx, p.y - ptr.sy) > 12) ptr.moved = true;
  if (v.tool === 'path') {
    paintTo(tx, ty);
  } else if (v.tool === 'remove') {
    if ((tx !== ptr.lastX || ty !== ptr.lastY) && s.paths[key(tx, ty)]) removeAt(s, tx, ty);
    ptr.lastX = tx;
    ptr.lastY = ty;
  } else if (!ptr.moved) {
    return;
  } else if (ptr.habId) {
    const x = tx - ptr.offX, y = ty - ptr.offY;
    v.drag = { habId: ptr.habId, x, y, ok: canPlaceHabitat(s, x, y, ptr.habId) };
  } else {
    v.camX = ptr.camX + (p.x - ptr.sx);
    v.camY = ptr.camY + (p.y - ptr.sy);
    clampCam(layout(s, v));
  }
});

function release(e: PointerEvent, cancelled: boolean): void {
  if (!ptr || e.pointerId !== ptr.id) return;
  const p = pos(e), L = layout(s, v), was = ptr;
  ptr = null;
  if (cancelled) {
    v.drag = null;
    return;
  }
  if (was.ui) {
    if (uiHit(L, p.x, p.y) === was.ui) uiTap(L, was.ui);
  } else if (v.tool === 'path' || v.tool === 'remove') {
    saveGame();
  } else if (v.drag) {
    if (v.drag.ok) moveHabitat(s, v.drag.habId, v.drag.x, v.drag.y);
    v.drag = null;
    saveGame();
  } else if (!was.moved) {
    tapTile(...tileAt(p.x, p.y));
  }
}
canvas.addEventListener('pointerup', e => release(e, false));
canvas.addEventListener('pointercancel', e => release(e, true));
canvas.addEventListener('contextmenu', e => e.preventDefault());

// -------------------------------------------------------------------- loop

let last = 0;
let acc = 0;

function frame(ts: number): void {
  let dt = last ? (ts - last) / 1000 : 0;
  last = ts;
  if (dt > 0.25) dt = 0; // the tab was hidden or stalled: no jump in time
  acc += dt;
  for (let n = 0; acc >= T.step && n < 5; n++) {
    step(s);
    acc -= T.step;
  }
  if (v.resetArmed > 0) v.resetArmed -= dt;
  const L = layout(s, v);
  v.hand = guide(L);
  draw(ctx, s, v, L);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveGame();
  last = 0;
  acc = 0;
});
window.addEventListener('pagehide', saveGame);
window.addEventListener('resize', resize);
setInterval(saveGame, 10000);

// A small handle for smoke tests.
(window as unknown as { __zoo: unknown }).__zoo = {
  get state() { return s; }, view: v, layout: () => layout(s, v),
  sim: { placeHabitat, addAnimal, setFood, addItem, placeStand, setPath, callVet, step },
};

resize();
requestAnimationFrame(frame);
