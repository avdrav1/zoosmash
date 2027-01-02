// Entry point: game loop, touch input, saving, sound, and the first-minute guide.

import { T, GATE, SPECIES, NAMES, ANIMAL_NAMES } from './data';
import type { Biome, FoodId, ItemId, SpeciesId, DecorId, ShopId, GearId } from './data';
import {
  newState, step, exportSave, importSave, habitatAt, canPlaceHabitat, placeHabitat, moveHabitat,
  setPath, placeStand, placeDecor, addAnimal, setFood, refill, addItem, scoop, callVet, smashAt, skipGoal,
  reachableHabitats, key, bounds, catchMonkey, renameHabitat, careFor, release, renameAnimal,
  water, scrub, addGear, canRelease, releasePrize, unmet, meet, quizPrize, setRanger,
} from './sim';
import type { State } from './sim';
import { draw, layout, setDpr, catOf, animalAt, animalSpot } from './view';
import type { View, Layout, Box } from './view';
import { play, unlockAudio } from './audio';
import { ART } from './art';
import { FACTS } from './facts';
import { quizFor, inSentence } from './quiz';

// Three zoos can be kept side by side. The first keeps the key every earlier
// save used, so a zoo from before there were slots turns up as Zoo 1.
const SLOTS = 3;
const SLOT_KEY = 'zoosmash.slot';
const saveKey = (n: number): string => (n === 1 ? 'zoosmash.save' : 'zoosmash.save.' + n);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// ------------------------------------------------------------------ saving

/** Reads storage, or returns null where storage is missing or blocked. */
function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

let slot = Math.min(SLOTS, Math.max(1, Number(stored(SLOT_KEY)) || 1));

function loadGame(n = slot): State | null {
  const raw = stored(saveKey(n));
  return raw ? importSave(raw) : null;
}

/** Saves the zoo being played. Returns false where storage is missing or full; the game still plays. */
function saveGame(): boolean {
  try {
    localStorage.setItem(saveKey(slot), exportSave(s));
    localStorage.setItem(SLOT_KEY, String(slot));
    return true;
  } catch {
    return false;
  }
}

const freshZoo = (): State => newState((Date.now() | 0) || 1);

let s: State = loadGame() ?? freshZoo();

const v: View = {
  w: 0, h: 0, u: 1, tile: 64, camX: 0, camY: 0,
  tool: 'hand', cat: null, selected: null, journal: false, page: 0, drag: null, hand: null,
  parts: [], shake: 0, ball: null,
};

const sfx = (name: string): void => play(name, s.muted);

// Keeps the zoo across a page update when the host offers it.
const hot = (window as unknown as { claude?: { hot?: any } }).claude?.hot;
hot?.snapshot?.(() => ({ save: exportSave(s) }));
hot?.ready?.((d: { save?: string } | undefined) => {
  const restored = d?.save ? importSave(d.save) : null;
  if (restored) s = restored;
});

// ------------------------------------------------------------------ screen

let base = 0; // tile size at normal zoom for this screen

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Zoom out as far as fitting the whole zoo on screen; zoom in to 1.75 times normal. */
function zoomLimits(L: Layout): { min: number; max: number } {
  const b = bounds(s);
  const fit = Math.min(v.w / (b.x1 - b.x0 + 3), (L.barTop - L.mapTop) / (b.y1 - b.y0 + 3));
  return { min: Math.min(base, Math.max(16, fit)), max: base * 1.75 };
}

/** Changes the tile size while keeping the spot under (ax, ay) where it is. */
function zoomTo(tile: number, ax: number, ay: number): void {
  const L = layout(s, v), lim = zoomLimits(L);
  const wx = (ax - v.camX) / v.tile, wy = (ay - v.camY) / v.tile;
  v.tile = clamp(tile, lim.min, lim.max);
  v.camX = ax - wx * v.tile;
  v.camY = ay - wy * v.tile;
  clampCam(L);
}

function clampCam(L: Layout): void {
  const b = bounds(s), t = v.tile;
  v.camX = Math.min(v.w / 2 - b.x0 * t, Math.max(v.w / 2 - (b.x1 + 1) * t, v.camX));
  const midY = (L.mapTop + L.barTop) / 2;
  v.camY = Math.min(midY - b.y0 * t, Math.max(midY - (b.y1 + 1) * t, v.camY));
}

/** Centers the zoo, or the gate when the zoo is larger than the screen. */
function center(): void {
  const L = layout(s, v), b = bounds(s), t = v.tile;
  const areaW = (b.x1 - b.x0 + 1) * t, areaH = (b.y1 - b.y0 + 1) * t;
  v.camX = areaW <= v.w ? (v.w - areaW) / 2 - b.x0 * t : v.w / 2 - (GATE.x + 0.5) * t;
  const room = L.barTop - L.mapTop; // the strip between the top controls and the build bar
  v.camY = areaH <= room ? L.mapTop + (room - areaH) / 2 - b.y0 * t : L.barTop - 4 - (b.y1 + 1) * t;
  clampCam(L);
}

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  v.w = window.innerWidth;
  v.h = window.innerHeight;
  canvas.width = Math.round(v.w * dpr);
  canvas.height = Math.round(v.h * dpr);
  // Size the canvas to the visible window, not 100vh, which on a phone can
  // hide the build bar behind the browser's own toolbar.
  canvas.style.width = v.w + 'px';
  canvas.style.height = v.h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  setDpr(dpr);
  v.u = Math.min(1.6, Math.max(0.6, Math.min(v.w / 1024, v.h / 768)));
  // Keep the current zoom level across a rotation or window resize.
  const was = base;
  base = Math.max(40, Math.round(64 * v.u));
  const lim = zoomLimits(layout(s, v));
  v.tile = clamp(was ? v.tile * (base / was) : base, lim.min, lim.max);
  center();
}

const tileAt = (x: number, y: number): [number, number] =>
  [Math.floor((x - v.camX) / v.tile), Math.floor((y - v.camY) / v.tile)];
const tileCenter = (tx: number, ty: number) =>
  ({ x: v.camX + (tx + 0.5) * v.tile, y: v.camY + (ty + 0.5) * v.tile });

// ------------------------------------------------------------------- guide

type Spot = { x: number; y: number; down?: boolean };

/** Where the pointing hand goes next, worked out from the zoo itself. */
function guide(L: Layout): Spot | null {
  if (s.guideDone) return null;
  const top = (b: Box | undefined): Spot | null => (b ? { x: b.x + b.w / 2, y: b.y, down: true } : null);
  // Points at the map once the tool is chosen; before that, at the button that leads to it.
  const via = (tool: string, spot: Spot): Spot | null => {
    if (v.tool === tool) return spot;
    const cat = catOf(tool);
    if (!cat) return top(L.bar.find(b => b.id === tool));
    return v.cat === cat ? top(L.tray.find(b => b.id === tool)) : top(L.bar.find(b => b.id === cat));
  };

  const h = s.habitats[0];
  if (!h) return via('hab:grass', tileCenter(GATE.x + 0.5, bounds(s).y0 + 3.5));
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
    if (v.tool !== 'path') return via('path', mid);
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

const inside = (b: Box | null, x: number, y: number): boolean =>
  !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function uiHit(L: Layout, x: number, y: number): string | null {
  if (L.journal) {
    if (inside(L.journal.close, x, y)) return 'close';
    if (inside(L.journal.prev, x, y)) return 'prev';
    if (inside(L.journal.next, x, y)) return 'next';
    return inside(L.journal.box, x, y) ? 'journal' : 'close'; // a tap outside closes it
  }
  if (inside(L.releaseBtn, x, y)) return 'release';
  if (inside(L.rangerBtn, x, y)) return 'ranger';
  if (inside(L.nameBtn, x, y) && s.habitats.some(h => h.id === v.selected)) return 'name';
  if (inside(L.news, x, y)) return 'news';
  for (const b of L.tray) if (inside(b, x, y)) return 'tray:' + b.id;
  if (inside(L.trayBox, x, y)) return 'tray';
  for (const b of L.bar) if (inside(b, x, y)) return 'bar:' + b.id;
  if (y >= L.barTop) return 'bar';
  if (inside(L.skip, x, y)) return 'skip';
  for (const b of [L.goal, L.menu, L.book, L.sound, L.zoomIn, L.zoomOut, L.star]) if (inside(b, x, y)) return b.id;
  return null;
}

function fx(tx: number, ty: number, icon: string): void {
  s.fx.push({ x: tx, y: ty, icon, t: 1.2 });
}

/**
 * The naming box: a text field, a dice button for a random name, and a save
 * button. It is ordinary HTML over the canvas so the device keyboard works.
 * Typing is optional; the dice names a habitat with one finger.
 */
function openNaming(
  current: string, what: string, pool: string[], save: (name: string) => void,
  bye?: { prize: number; go: () => void },
): void {
  if (document.getElementById('naming')) return;
  const ink = '#4a3422';
  const back = document.createElement('div');
  back.id = 'naming';
  back.style.cssText = 'position:fixed;inset:0;background:rgba(40,30,20,.55);display:flex;align-items:flex-start;'
    + 'justify-content:center;padding-top:14vh;z-index:10';
  const box = document.createElement('div');
  box.style.cssText = `background:#f6e6c8;border:3px solid ${ink};border-radius:18px;padding:14px;display:flex;gap:10px;`
    + 'align-items:center;box-shadow:0 6px 0 rgba(60,40,20,.3)';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = T.nameMax;
  input.value = current;
  input.placeholder = 'Name';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', what);
  input.style.cssText = `font:800 24px ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif;color:${ink};`
    + `width:min(${bye ? 32 : 48}vw,250px);height:58px;box-sizing:border-box;padding:0 14px;border:3px solid ${ink};border-radius:14px;`
    + 'background:#fffdf5;outline:none';
  const button = (icon: string, text: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', text);
    b.style.cssText = `width:58px;height:58px;flex:none;padding:0;border:3px solid ${ink};border-radius:14px;`
      + 'background:#fff9ea;cursor:pointer';
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    c.style.cssText = 'position:static;width:44px;height:44px;display:block;margin:auto;pointer-events:none';
    const g = c.getContext('2d')!;
    g.translate(48, 48);
    g.scale(0.9, 0.9);
    ART[icon]?.(g);
    b.appendChild(c);
    return b;
  };
  const dice = button('dice', 'Random name'), ok = button('✅', 'Save name');
  const close = (keep: boolean): void => {
    if (keep) {
      save(input.value);
      saveGame();
      sfx('animal');
    }
    back.remove();
  };
  dice.onclick = () => {
    let pick = input.value;
    while (pick === input.value) pick = pool[Math.floor(Math.random() * pool.length)];
    input.value = pick;
    sfx('tap');
  };
  ok.onclick = () => close(true);
  input.onkeydown = e => {
    if (e.key === 'Enter') close(true);
    else if (e.key === 'Escape') close(false);
  };
  back.onpointerdown = e => {
    if (e.target === back) close(false); // a tap outside cancels
  };
  box.append(input, dice, ok);
  if (bye) {
    // Release to the wild. It takes two taps, so a slip cannot send a friend away.
    const dove = button('dove', 'Release to the wild');
    dove.style.position = 'relative';
    if (bye.prize > 0) {
      const tag = document.createElement('span');
      tag.textContent = '+' + bye.prize + '★';
      tag.style.cssText = `position:absolute;right:-8px;bottom:-10px;font:800 13px system-ui,sans-serif;color:${ink};`
        + `background:#ffd23f;border:2px solid ${ink};border-radius:9px;padding:0 5px;pointer-events:none`;
      dove.appendChild(tag);
    }
    let armed = 0;
    dove.onclick = () => {
      if (armed) {
        clearTimeout(armed);
        bye.go();
        saveGame();
        back.remove();
        return;
      }
      sfx('tap');
      dove.style.background = '#ffd9d9';
      dove.style.borderColor = '#d9534f';
      dove.setAttribute('aria-label', 'Tap again to release');
      armed = window.setTimeout(() => {
        armed = 0;
        dove.style.background = '#fff9ea';
        dove.style.borderColor = ink;
        dove.setAttribute('aria-label', 'Release to the wild');
      }, 3000);
    };
    box.append(dove);
  }
  back.appendChild(box);
  document.body.appendChild(back);
  // With a mouse, start typing at once. On touch, wait for a tap so the
  // keyboard does not cover the dice for a child who only wants to roll.
  if (window.matchMedia?.('(pointer: fine)').matches) input.focus();
}

// ------------------------------------------------------- meet the animal

/** A small canvas with one piece of art on it, for use in HTML. */
function artCanvas(icon: string, px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px * 2;
  c.style.cssText = `position:static;width:${px}px;height:${px}px;display:block;margin:0 auto;pointer-events:none;flex:none`;
  const g = c.getContext('2d')!;
  g.translate(px, px);
  g.scale((px * 2) / 110, (px * 2) / 110);
  ART[icon]?.(g);
  return c;
}

/**
 * The "Meet the animal" card: a fact and one question about a species the
 * player has just unlocked. A right answer earns stars; a wrong one shows the
 * right answer and costs nothing. Either way the animal is theirs to place.
 */
function openMeet(id: SpeciesId, after: () => void): void {
  if (document.getElementById('meet')) return;
  const sp = SPECIES[id], quiz = quizFor(id), prize = quizPrize(id);
  const ink = '#4a3422';
  const font = 'ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif';
  const back = document.createElement('div');
  back.id = 'meet';
  back.style.cssText = 'position:fixed;inset:0;background:rgba(40,30,20,.55);display:flex;align-items:center;'
    + 'justify-content:center;z-index:10';
  const box = document.createElement('div');
  box.style.cssText = `background:#f6e6c8;border:3px solid ${ink};border-radius:18px;padding:12px 14px;box-sizing:border-box;`
    + `width:min(94vw,440px);max-height:96vh;overflow-y:auto;color:${ink};font:800 17px ${font};text-align:center;`
    + 'box-shadow:0 6px 0 rgba(60,40,20,.3);display:flex;flex-direction:column;gap:8px';
  const el = (tag: string, css: string, text = ''): HTMLElement => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  };
  const short = window.innerHeight < 480; // a phone on its side: the picture sits beside the words
  const top = el('div', `display:flex;align-items:center;gap:10px;flex-direction:${short ? 'row' : 'column'}`);
  const words = el('div', 'display:flex;flex-direction:column;gap:6px;flex:1');
  words.append(
    el('div', `font:800 22px ${font}`, `Meet the ${inSentence(id)}!`),
    el('div', `font:700 16px ${font};line-height:1.3`, FACTS[id]),
  );
  top.append(artCanvas(sp.icon, short ? 84 : 112), words);
  const ask = el('div', `font:800 18px ${font};margin-top:2px`, quiz.text);
  const row = el('div', 'display:flex;gap:8px');
  const result = el('div', `font:800 17px ${font};min-height:22px`, `A right answer wins ${prize} ★`);
  const go = el('button', `font:800 18px ${font};color:${ink};min-height:52px;border:3px solid ${ink};border-radius:14px;`
    + 'background:#c9f0b8;cursor:pointer;display:none', 'Place it in the zoo') as HTMLButtonElement;
  go.type = 'button';
  let answered = false;
  const close = (): void => {
    back.remove();
    if (answered) after();
  };
  go.onclick = close;
  const buttons = quiz.options.map((o, i) => {
    const b = el('button', `flex:1;min-width:0;min-height:64px;padding:6px 4px;border:3px solid ${ink};border-radius:14px;`
      + `background:#fff9ea;color:${ink};font:800 16px ${font};cursor:pointer`) as HTMLButtonElement;
    b.type = 'button';
    if (o.icon) b.append(artCanvas(o.icon, 46));
    b.append(el('div', 'margin-top:2px', o.label));
    b.onclick = () => {
      if (answered) return;
      answered = true;
      const right = i === quiz.answer;
      const won = meet(s, id, right);
      saveGame();
      buttons[quiz.answer].style.background = '#c9f0b8';
      if (!right) b.style.background = '#ffb3ae';
      for (const other of buttons) other.style.cursor = 'default';
      result.textContent = right ? `Yes! You win ${won} ★` : `Not quite. It is ${quiz.options[quiz.answer].label.toLowerCase()}.`;
      sfx(right ? 'goal' : 'tap');
      go.style.display = 'block';
    };
    return b;
  });
  row.append(...buttons);
  box.append(top, ask, row, result, go);
  back.onpointerdown = e => {
    if (e.target === back) close(); // a tap outside closes it; an unanswered card comes back next time
  };
  back.appendChild(box);
  document.body.appendChild(back);
}

// ------------------------------------------------------------- zoos menu

/** Puts a zoo on screen: the view starts over and the map is centered. */
function show(zoo: State): void {
  s = zoo;
  Object.assign(v, { selected: null, tool: 'hand', cat: null, journal: false, drag: null, tile: base });
  plot = '';
  center();
}

/** Switches to another slot, saving the zoo being played first. An empty slot starts a new zoo. */
function playSlot(n: number): void {
  saveGame();
  const muted = s.muted;
  slot = n;
  const zoo = loadGame(n) ?? freshZoo();
  if (!stored(saveKey(n))) zoo.muted = muted;
  show(zoo);
  saveGame();
}

/** Starts a slot over. The zoo in it is gone for good. */
function restartSlot(n: number): void {
  if (n === slot) {
    const zoo = freshZoo();
    zoo.muted = s.muted;
    show(zoo);
    saveGame();
    return;
  }
  try {
    localStorage.removeItem(saveKey(n));
  } catch {
    /* nothing to remove */
  }
}

/** A line about a slot for the menu, or null if it is empty. */
function slotInfo(n: number): { stars: number; habitats: number; animals: number } | null {
  const zoo = n === slot ? s : loadGame(n);
  if (!zoo) return null;
  return {
    stars: zoo.stars, habitats: zoo.habitats.length,
    animals: zoo.habitats.reduce((sum, h) => sum + h.animals.filter(a => a.egg == null && a.status !== 'dead').length, 0),
  };
}

/**
 * The zoos menu: three slots to play, start, or start over, a save button,
 * and a way to carry a zoo to another device as a file. Ordinary HTML over
 * the canvas, like the naming box.
 */
function openMenu(): void {
  if (document.getElementById('zoos')) return;
  saveGame();
  const ink = '#4a3422';
  const font = 'ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif';
  const back = document.createElement('div');
  back.id = 'zoos';
  back.style.cssText = 'position:fixed;inset:0;background:rgba(40,30,20,.55);display:flex;align-items:center;'
    + 'justify-content:center;z-index:10';
  const box = document.createElement('div');
  box.style.cssText = `background:#f6e6c8;border:3px solid ${ink};border-radius:18px;padding:12px;box-sizing:border-box;`
    + `width:min(94vw,470px);max-height:94vh;overflow-y:auto;color:${ink};font:800 17px ${font};`
    + 'box-shadow:0 6px 0 rgba(60,40,20,.3);display:flex;flex-direction:column;gap:8px';
  const el = (tag: string, css: string, text = ''): HTMLElement => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  };
  const btn = (text: string, color: string, act: () => void): HTMLButtonElement => {
    const b = el('button', `font:800 16px ${font};color:${ink};min-height:48px;padding:0 12px;border:3px solid ${ink};`
      + `border-radius:14px;background:${color};cursor:pointer;flex:none`, text) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = act;
    return b;
  };
  /** A button that must be tapped twice within three seconds. */
  const sure = (text: string, act: () => void): HTMLButtonElement => {
    let armed = 0;
    const b = btn(text, '#fff9ea', () => {
      if (armed) {
        clearTimeout(armed);
        act();
        return;
      }
      sfx('tap');
      b.textContent = 'Sure? Tap again';
      b.style.background = '#ffb3ae';
      armed = window.setTimeout(() => {
        armed = 0;
        b.textContent = text;
        b.style.background = '#fff9ea';
      }, 3000);
    });
    return b;
  };
  const close = (): void => back.remove();
  const note = el('div', `font:700 14px ${font};min-height:18px;text-align:center`, 'The game saves by itself as you play.');
  const say = (text: string): void => { note.textContent = text; };

  const paint = (): void => {
    box.textContent = '';
    const head = el('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px');
    head.append(el('div', `font:800 22px ${font}`, 'My zoos'), btn('✕', '#fff9ea', close));
    (head.lastChild as HTMLElement).setAttribute('aria-label', 'Close');
    box.append(head);
    for (let n = 1; n <= SLOTS; n++) {
      const info = slotInfo(n), mine = n === slot;
      const row = el('div', `display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border:3px solid ${ink};`
        + `border-radius:14px;background:${mine ? '#fff3b8' : '#fffdf5'}`);
      row.dataset.slot = String(n);
      const text = el('div', 'flex:1 1 130px;min-width:0');
      text.append(el('div', '', 'Zoo ' + n + (mine ? ' (playing now)' : '')));
      text.append(el('div', `font:700 14px ${font}`, info
        ? `★ ${info.stars} · ${info.habitats} ${info.habitats === 1 ? 'habitat' : 'habitats'} · ${info.animals} ${info.animals === 1 ? 'animal' : 'animals'}`
        : 'Empty'));
      row.append(text);
      if (!mine) {
        row.append(btn(info ? 'Play' : 'New zoo', '#c9f0b8', () => {
          playSlot(n);
          sfx('place');
          close();
        }));
      }
      if (info) {
        row.append(sure('Start over', () => {
          restartSlot(n);
          sfx('place');
          if (n === slot) close();
          else paint();
        }));
      }
      box.append(row);
    }
    const tools = el('div', 'display:flex;gap:8px;flex-wrap:wrap');
    const grow = (b: HTMLButtonElement): HTMLButtonElement => {
      b.style.flex = '1 1 120px';
      return b;
    };
    tools.append(
      grow(btn('Save now', '#cfe6ff', () => say(saveGame() ? 'Saved! Zoo ' + slot + ' is safe on this device.' : 'This device would not save. Try "Save to a file".'))),
      grow(btn('Save to a file', '#fff9ea', () => say(saveToFile() ? 'Look for zoosmash-zoo-' + slot + '.json in your downloads.' : 'This device would not make a file.'))),
      grow(btn('Load from a file', '#fff9ea', () => loadFromFile(text => {
        say(text);
        if (text.startsWith('Loaded')) paint();
      }))),
    );
    box.append(tools, note);
  };
  paint();
  back.onpointerdown = e => {
    if (e.target === back) close(); // a tap outside closes it
  };
  back.appendChild(box);
  document.body.appendChild(back);
}

/** Downloads the zoo being played as a file, to carry to another device. */
function saveToFile(): boolean {
  try {
    const url = URL.createObjectURL(new Blob([exportSave(s)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zoosmash-zoo-' + slot + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

/** Loads a zoo file into the first empty slot, so it never replaces a zoo. */
function loadFromFile(done: (message: string) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const raw = await file.text().catch(() => '');
    done(loadZooText(raw));
  };
  input.click();
}

/** Puts a saved zoo's text into the first empty slot and plays it. Returns a message for the menu. */
function loadZooText(raw: string): string {
  const zoo = importSave(raw);
  if (!zoo) return 'That file is not a Zoosmash zoo.';
  let free = 0;
  for (let n = SLOTS; n >= 1; n--) if (n !== slot && !stored(saveKey(n))) free = n;
  if (!free) return 'No empty slot. Start one over first, then load.';
  saveGame();
  slot = free;
  show(zoo);
  if (!saveGame()) return 'This device would not save the loaded zoo.';
  return 'Loaded into Zoo ' + free + '. You are playing it now.';
}

function uiTap(L: Layout, id: string): void {
  sfx('tap');
  if (id === 'close') {
    v.journal = false;
  } else if (id === 'menu') {
    openMenu();
    return;
  } else if (id === 'name') {
    const h = s.habitats.find(h => h.id === v.selected);
    if (h) openNaming(h.name, 'Habitat name', NAMES, name => renameHabitat(s, h.id, name));
  } else if (id === 'release') {
    if (v.selected != null && release(s, v.selected)) saveGame();
    return;
  } else if (id === 'ranger') {
    const h = s.habitats.find(h => h.id === v.selected);
    if (h) setRanger(s, h.id, !h.ranger);
  } else if (id === 'news') {
    // Tapping the "new baby" banner lets the player rename the baby.
    const n = s.news;
    const a = n && s.habitats.find(h => h.id === n.habId)?.animals.find(a => a.id === n.animalId);
    if (n && a) openNaming(a.name ?? '', 'Baby name', ANIMAL_NAMES, name => renameAnimal(s, n.habId, n.animalId, name));
    s.news = null;
  } else if (id === 'zoomIn' || id === 'zoomOut') {
    zoomTo(v.tile * (id === 'zoomIn' ? 1.3 : 1 / 1.3), v.w / 2, L.barTop / 2);
    return;
  } else if (id === 'prev' || id === 'next') {
    const pages = L.journal ? L.journal.pages : 1;
    v.page = clamp(v.page + (id === 'next' ? 1 : -1), 0, pages - 1);
    return;
  } else if (id === 'book') {
    v.journal = true;
    v.page = 0;
  } else if (id === 'sound') {
    s.muted = !s.muted;
    sfx('tap');
  } else if (id === 'skip') {
    skipGoal(s);
  } else if (id.startsWith('tray:')) {
    const b = L.tray.find(b => 'tray:' + b.id === id);
    if (!b) return;
    if (b.lock) {
      sfx('error');
      fx(...tileAt(b.x + b.w / 2, b.y), '🔒');
      return;
    }
    const [kind, arg] = b.id.split(':');
    if (kind === 'animal' && unmet(s, arg as SpeciesId)) {
      // The first pick of a new animal opens its card; the animal is in hand once the card closes.
      openMeet(arg as SpeciesId, () => {
        v.tool = b.id;
        v.selected = null;
        saveGame();
      });
      return;
    }
    v.tool = v.tool === b.id ? 'hand' : b.id;
    v.selected = null;
  } else if (id.startsWith('bar:')) {
    const tool = id.slice(4);
    if (tool.startsWith('cat:')) {
      v.cat = v.cat === tool ? null : tool;
    } else {
      v.tool = v.tool === tool ? 'hand' : tool;
      v.cat = null;
      if (v.tool !== 'hand') v.selected = null;
    }
  }
  saveGame();
}

/** Handles a tap on the map. (px, py) is the exact spot in tiles, for tapping an animal. */
function tapTile(tx: number, ty: number, px = tx, py = ty): void {
  const h = habitatAt(s, tx, ty);
  const [kind, arg] = v.tool.split(':');
  let ok = true;
  let sound = '';
  if (kind === 'hand') {
    if (!h) {
      v.selected = null;
    } else if (scoop(s, h.id, tx - h.x, ty - h.y)) {
      fx(tx, ty, '✨');
      sound = 'scoop';
    } else if (tx === h.x && ty === h.y + 3 && refill(s, h.id)) {
      fx(tx, ty, '💕');
      sound = 'feed';
    } else if (tx === h.x && ty === h.y + 2 && water(s, h.id)) {
      fx(tx, ty, '💧');
      sound = 'water';
    } else if (careFor(s, h.id)) {
      sound = ''; // the simulation reports the care sound itself
    } else {
      // In a selected habitat the animals wear name tags; a tap on one renames it.
      const who = v.selected === h.id ? animalAt(s, h, px, py) : undefined;
      if (who) {
        openNaming(who.name ?? '', 'Animal name', ANIMAL_NAMES, name => renameAnimal(s, h.id, who.id, name),
          canRelease(s, who) ? { prize: releasePrize(s, who), go: () => release(s, h.id, who.id) } : undefined);
      }
      if (!who) v.selected = v.selected === h.id ? null : h.id;
      sound = 'tap';
    }
  } else if (kind === 'hab') {
    // Center the habitat on the tap, then nudge it inside the zoo.
    const b = bounds(s), n = T.habSize;
    const px = Math.min(b.x1 - n + 1, Math.max(b.x0, tx - 1));
    const py = Math.min(b.y1 - n + 1, Math.max(b.y0, ty - 1));
    ok = placeHabitat(s, px, py, arg as Biome) > 0;
    if (ok) Object.assign(v, { tool: 'hand', cat: null });
    sound = 'place';
  } else if (kind === 'shop') {
    ok = placeStand(s, tx, ty, arg as ShopId);
    if (ok) Object.assign(v, { tool: 'hand', cat: null });
    sound = 'place';
  } else if (kind === 'decor') {
    ok = placeDecor(s, tx, ty, arg as DecorId); // stays selected, to place several
    sound = 'place';
  } else if (kind === 'animal') {
    ok = !!h && addAnimal(s, h.id, arg as SpeciesId);
    if (ok) fx(tx, ty, '💕');
    sound = 'animal';
  } else if (kind === 'food') {
    ok = !!h && setFood(s, h.id, arg as FoodId);
    sound = 'feed';
  } else if (kind === 'item') {
    ok = !!h && addItem(s, h.id, arg as ItemId);
    sound = 'place';
  } else if (kind === 'gear') {
    ok = !!h && addGear(s, h.id, arg as GearId);
    sound = 'place';
  } else if (kind === 'vet') {
    ok = !!h && callVet(s, h.id);
    sound = 'vet';
  }
  if (!ok) fx(tx, ty, '🚫');
  sfx(ok ? sound : 'error');
  saveGame();
}

const DEBRIS = {
  path: ['#ecd9a6', '#c9ab72', '#dcc48c'],
  stand: ['#f0485a', '#fff', '#d9a066'],
  decor: ['#c98b4f', '#7ccf5a', '#aab7c8'],
  crack: ['#a06a35', '#d9a164'],
  habitat: ['#a06a35', '#d9a164', '#6fc24f', '#c9503a', '#fff'],
};

/** Throws debris from a tile. Effects only; the zoo itself changed in smashAt. */
function burst(tx: number, ty: number, n: number, colors: string[], spread: number): void {
  for (let i = 0; i < n; i++) {
    v.parts.push({
      x: tx + (Math.random() - 0.5) * spread, y: ty + (Math.random() - 0.5) * spread,
      vx: (Math.random() - 0.5) * 7, vy: -2 - Math.random() * 5,
      t: 0.5 + Math.random() * 0.5, c: colors[i % colors.length], r: 0.05 + Math.random() * 0.08,
    });
  }
}

function smash(tx: number, ty: number): void {
  const h = habitatAt(s, tx, ty);
  const hit = smashAt(s, tx, ty);
  if (!hit) {
    fx(tx, ty, '🚫');
    sfx('error');
    return;
  }
  v.ball = { x: tx, y: ty, t: 0.25 };
  if (hit === 'crack') {
    v.shake = 0.12;
    burst(tx, ty, 8, DEBRIS.crack, 0.8);
    sfx('crack');
  } else if (hit === 'habitat' && h) {
    v.shake = 0.45;
    burst(h.x + 1.5, h.y + 1.5, 60, DEBRIS.habitat, T.habSize);
    fx(h.x + 1.5, h.y + 1.5, 'boom');
    if (v.selected === h.id) v.selected = null;
    sfx('smash');
  } else {
    v.shake = 0.15;
    burst(tx, ty, 12, DEBRIS[hit], 0.8);
    fx(tx, ty, 'boom');
    sfx('smash');
  }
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
  scrubId: number; // the muddy animal being washed, or 0
  scrubHab: number;
  rubX: number; // where the finger last was, in pixels
  rubY: number;
  rubbed: number; // pixels rubbed since the last bit of washing
}
let ptr: Ptr | null = null;

const pos = (e: MouseEvent) => {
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
    if (setPath(s, x, y)) sfx('tap');
  }
  ptr.lastX = tx;
  ptr.lastY = ty;
}

// Two fingers pinch to zoom and drag to pan. After a pinch, input is ignored
// until every finger lifts, so letting go never places or smashes anything.
const touches = new Map<number, { x: number; y: number }>();
let pinch: { d: number; tile: number; wx: number; wy: number } | null = null;
let swallow = false;

const pinchPoints = () => {
  const [a, b] = [...touches.values()];
  return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
};

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (v.journal) return;
  const p = pos(e);
  if (uiHit(layout(s, v), p.x, p.y)) return;
  // A trackpad pinch arrives as a wheel event with ctrlKey and small deltas.
  const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  zoomTo(v.tile * Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0015)), p.x, p.y);
}, { passive: false });

canvas.addEventListener('pointerdown', e => {
  unlockAudio();
  touches.set(e.pointerId, pos(e));
  if (touches.size === 2 && !v.journal) {
    ptr = null;
    v.drag = null;
    const { mx, my, d } = pinchPoints();
    pinch = { d, tile: v.tile, wx: (mx - v.camX) / v.tile, wy: (my - v.camY) / v.tile };
    swallow = true;
    return;
  }
  if (swallow || touches.size > 1) return;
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
    scrubId: 0, scrubHab: 0, rubX: p.x, rubY: p.y, rubbed: 0,
  };
  if (ptr.ui) return;
  if (v.tool === 'path') {
    if (setPath(s, tx, ty)) sfx('place');
  } else if (v.tool === 'smash') {
    smash(tx, ty);
  } else if (v.tool === 'hand') {
    const h = habitatAt(s, tx, ty);
    // A finger on a muddy animal washes it: tap a few times, or rub.
    const muddy = h && animalAt(s, h, (p.x - v.camX) / v.tile - 0.5, (p.y - v.camY) / v.tile - 0.5);
    if (h && muddy?.muddy && muddy.status === 'ok') {
      ptr.scrubId = muddy.id;
      ptr.scrubHab = h.id;
      rub(h.id, muddy.id, 1 / T.scrubTaps);
    } else if (h) {
      ptr.habId = h.id;
      ptr.offX = tx - h.x;
      ptr.offY = ty - h.y;
    }
  }
});

/** One bit of washing, with suds where the animal is. */
function rub(habId: number, animalId: number, amount: number): void {
  const h = s.habitats.find(h => h.id === habId);
  const i = h ? h.animals.findIndex(a => a.id === animalId) : -1;
  if (!h || i < 0) return;
  const spot = animalSpot(s, h, h.animals[i], i);
  const done = scrub(s, habId, animalId, amount);
  if (!done) return;
  fx(h.x + spot.x + (Math.random() - 0.5) * 0.5, h.y + spot.y - 0.1 + (Math.random() - 0.5) * 0.4, 'bubbles');
  if (done === 'scrub') sfx('rub');
}

canvas.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, pos(e));
  if (pinch && touches.size >= 2) {
    const { mx, my, d } = pinchPoints();
    const L = layout(s, v), lim = zoomLimits(L);
    v.tile = clamp(pinch.tile * (d / pinch.d), lim.min, lim.max);
    v.camX = mx - pinch.wx * v.tile;
    v.camY = my - pinch.wy * v.tile;
    clampCam(L);
    return;
  }
  if (!ptr || e.pointerId !== ptr.id || ptr.ui) return;
  const p = pos(e), [tx, ty] = tileAt(p.x, p.y);
  if (Math.hypot(p.x - ptr.sx, p.y - ptr.sy) > 12) ptr.moved = true;
  if (ptr.scrubId) {
    // Rubbing: every third of a tile of finger travel adds a little to the wash.
    ptr.rubbed += Math.hypot(p.x - ptr.rubX, p.y - ptr.rubY);
    ptr.rubX = p.x;
    ptr.rubY = p.y;
    while (ptr.rubbed > v.tile * 0.33) {
      ptr.rubbed -= v.tile * 0.33;
      rub(ptr.scrubHab, ptr.scrubId, 0.12);
    }
    return;
  }
  if (v.tool === 'path') {
    paintTo(tx, ty);
  } else if (v.tool === 'smash') {
    // Dragging smashes paths only, so a slip of the finger cannot level a habitat.
    if ((tx !== ptr.lastX || ty !== ptr.lastY) && s.paths[key(tx, ty)]) smash(tx, ty);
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

function pointerEnd(e: PointerEvent, cancelled: boolean): void {
  touches.delete(e.pointerId);
  if (pinch || swallow) {
    if (touches.size < 2) pinch = null;
    if (!touches.size) swallow = false;
    return;
  }
  if (!ptr || e.pointerId !== ptr.id) return;
  const p = pos(e), L = layout(s, v), was = ptr;
  ptr = null;
  if (cancelled) {
    v.drag = null;
    return;
  }
  if (was.ui) {
    if (uiHit(L, p.x, p.y) === was.ui) uiTap(L, was.ui);
  } else if (v.tool === 'path' || v.tool === 'smash' || was.scrubId) {
    saveGame();
  } else if (v.drag) {
    if (v.drag.ok) moveHabitat(s, v.drag.habId, v.drag.x, v.drag.y);
    sfx(v.drag.ok ? 'place' : 'error');
    v.drag = null;
    saveGame();
  } else if (!was.moved) {
    // The monkey can be caught with any tool in hand.
    const fxTile = (p.x - v.camX) / v.tile - 0.5, fyTile = (p.y - v.camY) / v.tile - 0.5;
    if (catchMonkey(s, fxTile, fyTile)) saveGame();
    else tapTile(...tileAt(p.x, p.y), fxTile, fyTile);
  }
}
canvas.addEventListener('pointerup', e => pointerEnd(e, false));
canvas.addEventListener('pointercancel', e => pointerEnd(e, true));
canvas.addEventListener('contextmenu', e => e.preventDefault());

// -------------------------------------------------------------------- loop

let last = 0;
let acc = 0;
let plot = '';

function frame(ts: number): void {
  let dt = last ? (ts - last) / 1000 : 0;
  last = ts;
  if (dt > 0.25) dt = 0; // the tab was hidden or stalled: no jump in time
  if (!v.journal) acc += dt; // the zoo waits while the journal is open
  for (let n = 0; acc >= T.step && n < 5; n++) {
    step(s);
    acc -= T.step;
  }
  // Sounds for things the simulation reports. A burst of wows plays as one.
  if (s.events.length) {
    for (const name of new Set(s.events)) sfx(name);
    s.events.length = 0;
  }
  // Recenter when a new plot opens.
  const b = bounds(s), plotNow = `${b.x0},${b.y0},${b.x1},${b.y1}`;
  if (plot && plot !== plotNow) {
    // Zoom out far enough to show the new land.
    v.tile = Math.min(v.tile, zoomLimits(layout(s, v)).min);
    center();
  }
  plot = plotNow;

  if (v.shake > 0) v.shake -= dt;
  if (v.ball && (v.ball.t -= dt) <= 0) v.ball = null;
  if (v.parts.length) {
    for (const p of v.parts) {
      p.t -= dt;
      p.vy += 14 * dt; // gravity
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    v.parts = v.parts.filter(p => p.t > 0);
  }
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
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
window.visualViewport?.addEventListener('resize', resize);
setInterval(saveGame, 10000);

// A small handle for smoke tests.
(window as unknown as { __zoo: unknown }).__zoo = {
  get state() { return s; }, view: v, layout: () => layout(s, v),
  get slot() { return slot; }, loadZooText, exportSave: () => exportSave(s),
  sim: { placeHabitat, addAnimal, setFood, addItem, placeStand, placeDecor, setPath, callVet, step, release, careFor, water, scrub, addGear, setRanger },
};

resize();
requestAnimationFrame(frame);
