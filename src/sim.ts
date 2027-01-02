// The simulation: all game state and rules. Nothing here touches the canvas.
// Time advances only through step(), in fixed steps of T.step seconds.

import { T, GATE, SPECIES, FOODS, ITEMS, GOALS, BIOMES, PLOTS, DECOR, SHOPS, GEAR, ANIMAL_NAMES } from './data';
import type { Biome, FoodId, ItemId, SpeciesId, DecorId, ShopId, GearId } from './data';

export interface Animal {
  id: number;
  species: SpeciesId;
  status: 'ok' | 'sick' | 'dead';
  zero: number; // seconds spent at zero hearts
  sick: number; // seconds spent sick
  boost: number; // seconds left of the post-Vet one-heart floor
  born?: number; // game time of birth, for animals born in the zoo
  since?: number; // game time of arrival, for animals the player placed
  muddy?: boolean; // needs a wash; costs this animal one heart
  scrub?: number; // progress of the wash under way, from 0 to 1
  egg?: number; // seconds left to hatch; set only while this is an egg
  name?: string; // given on arrival or at birth; the player can change it. Eggs have none yet
  rare?: boolean; // a golden animal
  careT?: number; // seconds until a baby next asks for care
  want?: number; // seconds left on a baby's current request
}

export interface Habitat {
  id: number;
  x: number;
  y: number;
  biome: Biome;
  animals: Animal[];
  food: FoodId | null;
  bowl: number; // seconds of food left
  water: number; // seconds of water left in the trough
  mudT: number; // seconds until one more animal gets muddy
  gear: GearId[]; // weather gear
  hot: boolean; // true during a heat wave with no sprinkler
  ranger: boolean; // the player has asked the ranger to release grown young from here
  items: ItemId[];
  poops: { x: number; y: number }[]; // offsets inside the habitat
  poopT: number;
  loveT: number; // seconds two animals have both held three hearts
  name: string; // set by the player; empty until named
  hits: number; // wrecking-ball hits taken
  hitT: number; // seconds until the cracks mend
}

export interface Visitor {
  id: number;
  x: number; // tile coordinates; whole numbers are tile centers
  y: number;
  route: [number, number][];
  mode: 'walk' | 'view' | 'drink' | 'lost' | 'gone';
  goal: 'hab' | 'shop' | 'exit';
  target: number;
  wait: number;
  age: number;
  seen: number[];
  drank: boolean;
  stops: ShopId[]; // treats and activities already enjoyed
  fresh: boolean; // has seen a habitat since the last stop
  wows: number; // habitats that have wowed this visitor
  bubble: string | null;
  bubbleT: number;
}

export interface Vet {
  habId: number;
  x: number;
  y: number;
  animalId: number | null;
  left: number;
}

/**
 * A zookeeper. Scoopers clear poop, feeders top up bowls and troughs, groomers
 * wash, and rangers release grown young from habitats the player has switched
 * them on for. They arrive as the zoo grows.
 */
export interface Keeper {
  role: 'scoop' | 'feed' | 'wash' | 'ranger';
  x: number;
  y: number;
  habId: number; // habitat she is heading to, or 0
  px: number; // the spot she is after, as an offset inside that habitat
  py: number;
  wait: number; // seconds left on the current job
}

export interface State {
  seed: number;
  nextId: number;
  time: number;
  stars: number; // lifetime stars; unlocks never spend them
  wows: number;
  goal: number; // index into GOALS
  goalBase: number; // wow count when the current goal started
  habitats: Habitat[];
  paths: Record<string, true>;
  stands: { id: number; x: number; y: number; kind: ShopId }[]; // stores and activities
  decor: { id: number; x: number; y: number; kind: DecorId }[];
  visitors: Visitor[];
  extras: number[]; // seconds left for visitors that are counted, not drawn
  vets: Vet[];
  staff: Keeper[]; // zookeepers; empty until the zoo is big enough
  spawnT: number;
  fx: { x: number; y: number; icon: string; t: number }[];
  guideDone: boolean;
  journal: SpeciesId[]; // stickers earned, in order
  babies: SpeciesId[]; // species that have had young here
  released: SpeciesId[]; // species with an animal released to the wild
  met: SpeciesId[]; // species whose "Meet the animal" card has been answered
  rares: SpeciesId[]; // species with a golden baby
  babyCount: number;
  releaseCount: number;
  news: { habId: number; animalId: number; t: number } | null; // the "new baby" banner
  farewell: { name: string; species: SpeciesId; stars: number; t: number } | null; // the ranger's "went to the wild" banner
  event: ZooEvent | null;
  eventT: number; // seconds until the next event
  events: string[]; // things that just happened, for sound; the game loop drains it
  seenStars: number;
  muted: boolean;
}

export interface ZooEvent {
  kind: 'monkey' | 'rain' | 'trip' | 'heat';
  left: number;
  total: number;
  x: number; // the monkey's position and target
  y: number;
  tx: number;
  ty: number;
}

export const key = (x: number, y: number): string => x + ',' + y;

export function newState(seed = 1): State {
  return {
    seed, nextId: 1, time: 0, stars: 0, wows: 0, goal: 0, goalBase: 0,
    habitats: [], paths: {}, stands: [], decor: [], visitors: [], extras: [], vets: [],
    spawnT: 5, fx: [], guideDone: false,
    staff: [], journal: [], babies: [], released: [], met: [], rares: [], babyCount: 0, releaseCount: 0, news: null, farewell: null, event: null, eventT: T.firstEvent, events: [], seenStars: 0, muted: false,
  };
}

/** Seeded random number in [0, 1). Keeps the simulation repeatable. */
function rnd(s: State): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function addFx(s: State, x: number, y: number, icon: string): void {
  s.fx.push({ x, y, icon, t: 1.2 });
}

function emit(s: State, name: string): void {
  s.events.push(name);
  if (s.events.length > 40) s.events.shift();
}

// ---------------------------------------------------------------- queries

export const unlocked = (s: State, stars: number): boolean => s.stars >= stars;

/** The unlocked part of the map. It grows with lifetime stars. */
export function bounds(s: State): { x0: number; y0: number; x1: number; y1: number } {
  let b = PLOTS[0];
  for (const p of PLOTS) if (s.stars >= p.stars) b = p;
  return b;
}

/** The next thing the player is working toward: its picture, its price, and the price before it. */
export function nextUnlock(s: State): { icon: string; at: number; from: number } | null {
  const all: { icon: string; at: number }[] = [
    ...Object.values(SPECIES).map(o => ({ icon: o.icon, at: o.unlock })),
    ...Object.values(SHOPS).map(o => ({ icon: o.icon, at: o.unlock })),
    ...Object.values(DECOR).map(o => ({ icon: o.icon, at: o.unlock })),
    ...Object.values(GEAR).map(o => ({ icon: o.icon, at: o.unlock })),
    ...PLOTS.map(p => ({ icon: 'land', at: p.stars })),
  ].sort((a, b) => a.at - b.at);
  const next = all.find(o => o.at > s.stars);
  if (!next) return null;
  const earlier = all.filter(o => o.at <= s.stars);
  return { ...next, from: earlier.length ? earlier[earlier.length - 1].at : 0 };
}

export const isBaby = (s: State, a: Animal): boolean => a.egg == null && a.born != null && s.time - a.born < T.babyGrow;

export function inBounds(s: State, x: number, y: number): boolean {
  const b = bounds(s);
  return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
}

export function habitatAt(s: State, x: number, y: number): Habitat | undefined {
  return s.habitats.find(h => x >= h.x && x < h.x + T.habSize && y >= h.y && y < h.y + T.habSize);
}

export function standAt(s: State, x: number, y: number) {
  return s.stands.find(st => st.x === x && st.y === y);
}

export function decorAt(s: State, x: number, y: number) {
  return s.decor.find(d => d.x === x && d.y === y);
}

/** True when a decoration stands close enough to brighten the habitat. */
export function boosted(s: State, h: Habitat): boolean {
  const r = T.decorRange, n = T.habSize;
  return s.decor.some(d => d.x >= h.x - r && d.x < h.x + n + r && d.y >= h.y - r && d.y < h.y + n + r);
}

function tileFree(s: State, x: number, y: number, ignoreHab = 0): boolean {
  if (!inBounds(s, x, y)) return false;
  if (x === GATE.x && y === GATE.y) return false;
  if (s.paths[key(x, y)]) return false;
  if (standAt(s, x, y) || decorAt(s, x, y)) return false;
  const h = habitatAt(s, x, y);
  return !h || h.id === ignoreHab;
}

export function canPlaceHabitat(s: State, x: number, y: number, ignoreHab = 0): boolean {
  for (let dx = 0; dx < T.habSize; dx++)
    for (let dy = 0; dy < T.habSize; dy++)
      if (!tileFree(s, x + dx, y + dy, ignoreHab)) return false;
  return true;
}

/** What a habitat's species needs, and whether each need is met. */
export function needs(h: Habitat): { biome: boolean; food: boolean; friend: boolean } | null {
  const first = h.animals[0];
  if (!first) return null;
  const sp = SPECIES[first.species];
  const living = h.animals.filter(a => a.status !== 'dead' && a.egg == null).length; // an egg is no company yet
  return {
    biome: sp.biome === h.biome,
    food: h.food === sp.food && h.bowl > 0,
    friend: sp.friend === 'buddy' ? living >= 2 : h.items.includes(sp.friend),
  };
}

/** Hatched, living animals: the ones that take up room. */
const living = (h: Habitat): number => h.animals.filter(a => a.status !== 'dead' && a.egg == null).length;

/** Care troubles. Each of the first three costs the whole habitat a heart; mud costs only the muddy animal one. */
export function troubles(h: Habitat): { thirsty: boolean; crowded: boolean; hot: boolean; muddy: boolean } {
  const n = living(h);
  return { thirsty: n > 0 && h.water <= 0, crowded: n > T.crowdAt, hot: n > 0 && h.hot, muddy: h.animals.some(a => a.muddy) };
}

/** Hearts from needs and habitat-wide troubles, before any per-animal state. */
export function baseHearts(h: Habitat): number {
  const n = needs(h);
  if (!n) return 0;
  const t = troubles(h);
  const c = Number(n.biome) + Number(n.food) + Number(n.friend)
    - Number(h.poops.length >= T.poopPenaltyAt) - Number(t.thirsty) - Number(t.crowded) - Number(t.hot);
  return Math.max(0, c);
}

export function hearts(h: Habitat, a: Animal): number {
  if (a.status !== 'ok' || a.egg != null) return 0;
  return Math.max(baseHearts(h) - (a.muddy ? 1 : 0), a.boost > 0 ? 1 : 0, 0);
}

export function totalHearts(s: State): number {
  let n = 0;
  for (const h of s.habitats) for (const a of h.animals) n += hearts(h, a);
  return n;
}

const wowWorthy = (h: Habitat): boolean => h.animals.some(a => hearts(h, a) >= T.wowHearts);

// ------------------------------------------------------------ pathfinding

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function walkable(s: State, x: number, y: number): boolean {
  return (x === GATE.x && y === GATE.y) || !!s.paths[key(x, y)];
}

function adjacent(h: Habitat, x: number, y: number): boolean {
  const n = T.habSize;
  const inX = x >= h.x && x < h.x + n;
  const inY = y >= h.y && y < h.y + n;
  return (inX && (y === h.y - 1 || y === h.y + n)) || (inY && (x === h.x - 1 || x === h.x + n));
}

/** Shortest walk from a tile to the nearest tile that passes the goal test. */
function routeTo(
  s: State, fx: number, fy: number, goal: (x: number, y: number) => boolean,
): [number, number][] | null {
  if (goal(fx, fy) && walkable(s, fx, fy)) return [];
  const prev = new Map<string, string | null>([[key(fx, fy), null]]);
  const queue: [number, number][] = [[fx, fy]];
  for (let i = 0; i < queue.length; i++) {
    const [cx, cy] = queue[i];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy, k = key(nx, ny);
      if (prev.has(k) || !walkable(s, nx, ny)) continue;
      prev.set(k, key(cx, cy));
      if (goal(nx, ny)) {
        const out: [number, number][] = [];
        let cur: string | null = k;
        while (cur && cur !== key(fx, fy)) {
          const [px, py] = cur.split(',').map(Number);
          out.unshift([px, py]);
          cur = prev.get(cur) ?? null;
        }
        return out;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** Habitats a visitor can reach by path from the gate. */
export function reachableHabitats(s: State): Habitat[] {
  const seen = new Set<string>([key(GATE.x, GATE.y)]);
  const queue: [number, number][] = [[GATE.x, GATE.y]];
  for (let i = 0; i < queue.length; i++) {
    const [cx, cy] = queue[i];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy, k = key(nx, ny);
      if (seen.has(k) || !walkable(s, nx, ny)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  return s.habitats.filter(h => queue.some(([x, y]) => adjacent(h, x, y)));
}

// ---------------------------------------------------------------- actions

export function placeHabitat(s: State, x: number, y: number, biome: Biome): number {
  if (!unlocked(s, BIOMES[biome].unlock) || !canPlaceHabitat(s, x, y)) return 0;
  const id = s.nextId++;
  s.habitats.push({ id, x, y, biome, animals: [], food: null, bowl: 0, water: T.waterSecs, mudT: T.mudAfter, gear: [], hot: false, ranger: false,
    items: [], poops: [], poopT: 0, loveT: 0, name: '', hits: 0, hitT: 0,
  });
  return id;
}

/** Names a habitat. Extra spaces are trimmed and long names are cut to fit the sign. */
export function renameHabitat(s: State, id: number, name: string): boolean {
  const h = s.habitats.find(h => h.id === id);
  if (!h) return false;
  h.name = name.replace(/\s+/g, ' ').trim().slice(0, T.nameMax).trim();
  return true;
}

export function moveHabitat(s: State, id: number, x: number, y: number): boolean {
  const h = s.habitats.find(h => h.id === id);
  if (!h || !canPlaceHabitat(s, x, y, id)) return false;
  h.x = x;
  h.y = y;
  return true;
}

export function setPath(s: State, x: number, y: number): boolean {
  if (!tileFree(s, x, y)) return false;
  s.paths[key(x, y)] = true;
  return true;
}

export function placeStand(s: State, x: number, y: number, kind: ShopId = 'drink'): boolean {
  if (!unlocked(s, SHOPS[kind].unlock) || !tileFree(s, x, y)) return false;
  s.stands.push({ id: s.nextId++, x, y, kind });
  return true;
}

export function addAnimal(s: State, habId: number, species: SpeciesId): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !unlocked(s, SPECIES[species].unlock)) return false;
  if (h.animals.length >= T.habMax) return false;
  if (h.animals.length && h.animals[0].species !== species) return false;
  if (!h.animals.length) h.water = T.waterSecs; // the first animal arrives to a full trough
  h.animals.push({ id: s.nextId++, species, status: 'ok', zero: 0, sick: 0, boost: 0, name: pickName(s, h), since: s.time });
  return true;
}

export function setFood(s: State, habId: number, food: FoodId): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !unlocked(s, FOODS[food].unlock)) return false;
  h.food = food;
  h.bowl = T.bowlSecs;
  return true;
}

export function refill(s: State, habId: number): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !h.food) return false;
  h.bowl = T.bowlSecs;
  return true;
}

/** Fills a habitat's water trough. */
export function water(s: State, habId: number): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || h.water >= T.waterSecs) return false;
  h.water = T.waterSecs;
  return true;
}

/** Adds a rain cover or a sprinkler. A habitat holds one of each. */
export function addGear(s: State, habId: number, gear: GearId): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !unlocked(s, GEAR[gear].unlock) || h.gear.includes(gear)) return false;
  h.gear.push(gear);
  return true;
}

/**
 * Scrubs a muddy animal. Each tap, or each bit of rubbing, adds to the wash;
 * when it is done the animal is clean. A player's wash earns a star, a groomer's does not.
 */
export function scrub(s: State, habId: number, animalId: number, amount = 1 / T.scrubTaps, byPlayer = true): 'scrub' | 'clean' | null {
  const h = s.habitats.find(h => h.id === habId);
  const a = h?.animals.find(a => a.id === animalId);
  if (!h || !a || !a.muddy) return null;
  a.scrub = (a.scrub ?? 0) + amount;
  if (a.scrub < 0.999) return 'scrub';
  a.muddy = false;
  a.scrub = 0;
  if (byPlayer) {
    s.stars += T.washStars;
    addFx(s, h.x + 1.5, h.y + 1.2, '⭐');
  }
  addFx(s, h.x + 1.5, h.y + 1.5, '✨');
  emit(s, 'wash');
  return 'clean';
}

export function addItem(s: State, habId: number, item: ItemId): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !unlocked(s, ITEMS[item].unlock) || h.items.includes(item)) return false;
  if (h.items.length >= T.itemMax) h.items.shift(); // the oldest toy makes room
  h.items.push(item);
  return true;
}

export function scoop(s: State, habId: number, dx: number, dy: number): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h) return false;
  const i = h.poops.findIndex(p => p.x === dx && p.y === dy);
  if (i < 0) return false;
  h.poops.splice(i, 1);
  return true;
}

/** Sends the Vet to a habitat that has a sick or dead animal. */
export function callVet(s: State, habId: number): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !h.animals.some(a => a.status !== 'ok')) return false;
  if (s.vets.some(v => v.habId === habId)) return false;
  s.vets.push({ habId, x: GATE.x, y: GATE.y, animalId: null, left: 0 });
  return true;
}

export type Smashed = 'path' | 'stand' | 'decor' | 'crack' | 'habitat';

/**
 * Swings the wrecking ball at a tile. Paths, stands, and decorations go in one
 * hit. A habitat cracks and falls on the last of T.smashHits; its animals are
 * sent home unharmed.
 */
export function smashAt(s: State, x: number, y: number): Smashed | null {
  if (s.paths[key(x, y)]) {
    delete s.paths[key(x, y)];
    return 'path';
  }
  const st = standAt(s, x, y);
  if (st) {
    s.stands.splice(s.stands.indexOf(st), 1);
    return 'stand';
  }
  const d = decorAt(s, x, y);
  if (d) {
    s.decor.splice(s.decor.indexOf(d), 1);
    return 'decor';
  }
  const h = habitatAt(s, x, y);
  if (!h) return null;
  h.hits++;
  h.hitT = T.smashReset;
  if (h.hits < T.smashHits) return 'crack';
  s.habitats.splice(s.habitats.indexOf(h), 1);
  return 'habitat';
}

export function placeDecor(s: State, x: number, y: number, kind: DecorId): boolean {
  if (!unlocked(s, DECOR[kind].unlock) || !tileFree(s, x, y)) return false;
  s.decor.push({ id: s.nextId++, x, y, kind });
  return true;
}

/** Answers one baby's request for care in this habitat. */
export function careFor(s: State, habId: number): boolean {
  const h = s.habitats.find(h => h.id === habId);
  const a = h?.animals.find(a => (a.want ?? 0) > 0);
  if (!h || !a) return false;
  a.want = 0;
  a.careT = T.careEvery * (0.7 + 0.6 * rnd(s));
  s.stars += T.careStars;
  addFx(s, h.x + 1.5, h.y + 1.2, '💖');
  emit(s, 'care');
  return true;
}

/** True when a species' "Meet the animal" card is still waiting. The free starter animals have none. */
export const unmet = (s: State, id: SpeciesId): boolean => SPECIES[id].unlock > 0 && !s.met.includes(id);

/** Stars for a right answer on a species' card. */
export const quizPrize = (id: SpeciesId): number => Math.max(T.quizStars, Math.round(SPECIES[id].unlock * T.quizShare));

/**
 * Records the answer to a species' "Meet the animal" card. A right answer
 * earns stars; a wrong one costs nothing. Each card counts once.
 */
export function meet(s: State, id: SpeciesId, right: boolean): number {
  if (!unmet(s, id) || !unlocked(s, SPECIES[id].unlock)) return 0;
  s.met.push(id);
  if (!right) return 0;
  const prize = quizPrize(id);
  s.stars += prize;
  emit(s, 'sticker');
  return prize;
}

/** Any healthy grown animal can be released. Babies, eggs, and sick animals stay. */
export const canRelease = (s: State, a: Animal): boolean => a.egg == null && a.status === 'ok' && !isBaby(s, a);

/**
 * True once an animal has lived in the zoo long enough to be ready for the
 * wild. Only a ready animal's release earns stars, so placing an animal and
 * releasing it straight away earns nothing.
 */
export function wildReady(s: State, a: Animal): boolean {
  return canRelease(s, a) && s.time - (a.born ?? a.since ?? 0) >= T.wildAfter;
}

/** Stars a release would earn right now. */
export function releasePrize(s: State, a: Animal): number {
  if (!wildReady(s, a)) return 0;
  return Math.max(T.releaseStars, Math.round(SPECIES[a.species].unlock * T.releaseShare)) * (a.rare ? T.rareTimes : 1);
}

/**
 * The animal the habitat's quick release button would send off: the one that
 * has lived here longest, if it is ready for the wild and two animals would stay behind.
 */
export function releasable(s: State, h: Habitat): Animal | undefined {
  if (living(h) <= 2) return undefined;
  const age = (a: Animal): number => s.time - (a.born ?? a.since ?? 0);
  return h.animals.filter(a => wildReady(s, a)).sort((p, q) => age(q) - age(p))[0];
}

/**
 * Releases an animal to the wild. With no animal named it is the quick
 * release above. A named animal can be any healthy grown one, down to the last.
 */
export function release(s: State, habId: number, animalId?: number): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h) return false;
  const a = animalId == null ? releasable(s, h) : h.animals.find(a => a.id === animalId && canRelease(s, a));
  if (!a) return false;
  sendOff(s, h, a, releasePrize(s, a));
  return true;
}

/** Takes an animal out of its habitat and into the wild, with whatever stars it earns. */
function sendOff(s: State, h: Habitat, a: Animal, prize: number): void {
  h.animals.splice(h.animals.indexOf(a), 1);
  addFx(s, h.x + 1.5, h.y + 1, 'dove');
  if (prize > 0) {
    s.stars += prize;
    s.releaseCount++;
    if (!s.released.includes(a.species)) s.released.push(a.species);
    addFx(s, h.x + 2.1, h.y + 1.3, '⭐');
  }
  emit(s, 'release');
}

/** True once a ranger works at the zoo, which is when habitats get their ranger switch. */
export const hasRanger = (s: State): boolean => s.staff.some(k => k.role === 'ranger');

/** Switches the ranger on or off for one habitat. It is off until the player turns it on. */
export function setRanger(s: State, habId: number, on: boolean): boolean {
  const h = s.habitats.find(h => h.id === habId);
  if (!h || !hasRanger(s)) return false;
  h.ranger = on;
  return true;
}

/**
 * The animal a ranger would release from a habitat right now, if any. She
 * only works where she is switched on and the family is full, and only takes
 * a grown animal that was born in the zoo and is ready for the wild: never
 * one the player placed, never a golden one, never a baby.
 */
export function rangerPick(s: State, h: Habitat): Animal | undefined {
  if (!h.ranger || h.animals.filter(a => a.status !== 'dead').length < T.crowdAt) return undefined;
  return h.animals.filter(a => a.born != null && !a.rare && wildReady(s, a)).sort((p, q) => p.born! - q.born!)[0];
}

export function renameAnimal(s: State, habId: number, animalId: number, name: string): boolean {
  const a = s.habitats.find(h => h.id === habId)?.animals.find(a => a.id === animalId);
  if (!a) return false;
  a.name = name.replace(/\s+/g, ' ').trim().slice(0, T.nameMax).trim() || a.name;
  return true;
}

/** Catches the escaped monkey if the tap lands on it. Coordinates are in tiles. */
export function catchMonkey(s: State, x: number, y: number): boolean {
  const e = s.event;
  if (!e || e.kind !== 'monkey' || Math.hypot(e.x - x, e.y - y) > 0.9) return false;
  s.stars += Math.max(T.monkeyStars, Math.round(s.stars * T.monkeyShare));
  addFx(s, e.x, e.y - 0.5, '⭐');
  emit(s, 'catch');
  s.event = null;
  s.eventT = T.eventEvery + rnd(s) * T.eventJitter;
  return true;
}

export function skipGoal(s: State): void {
  if (s.goal < GOALS.length) {
    s.goal++;
    s.goalBase = s.wows;
  }
}

/** Progress toward the current goal as [done, needed], or null when all are finished. */
export function goalProgress(s: State): [number, number] | null {
  const g = GOALS[s.goal];
  if (!g) return null;
  if (g.kind === 'wows') return [Math.min(g.n, s.wows - s.goalBase), g.n];
  if (g.kind === 'stand') return [Math.min(g.n, s.stands.length), g.n];
  if (g.kind === 'decor') return [Math.min(g.n, s.decor.length), g.n];
  if (g.kind === 'babies') return [Math.min(g.n, s.babyCount), g.n];
  if (g.kind === 'release') return [Math.min(g.n, s.releaseCount), g.n];
  let best = 0;
  for (const h of s.habitats)
    for (const a of h.animals) if (a.species === g.species) best = Math.max(best, hearts(h, a));
  return [Math.min(g.n, best), g.n];
}

// ------------------------------------------------------------------- step

/** Reserved spots: bowl, shelter, two item spots, trough, and sprinkler. Poop never lands there. */
const RESERVED = new Set(['0,3', '3,0', '3,3', '0,0', '0,2', '0,1']);

function addPoop(s: State, h: Habitat): void {
  if (h.poops.length >= T.poopMax) return;
  const free: { x: number; y: number }[] = [];
  for (let x = 0; x < T.habSize; x++)
    for (let y = 0; y < T.habSize; y++)
      if (!RESERVED.has(key(x, y)) && !h.poops.some(p => p.x === x && p.y === y)) free.push({ x, y });
  if (free.length) h.poops.push(free[Math.floor(rnd(s) * free.length)]);
}

function setBubble(v: Visitor, icon: string): void {
  v.bubble = icon;
  v.bubbleT = T.bubbleSecs;
}

function leave(s: State, v: Visitor): void {
  const r = routeTo(s, Math.round(v.x), Math.round(v.y), (x, y) => x === GATE.x && y === GATE.y);
  if (!r) {
    v.mode = 'gone';
    return;
  }
  v.goal = 'exit';
  v.route = r;
  v.mode = 'walk';
}

const nextTo = (st: { x: number; y: number }, x: number, y: number): boolean =>
  Math.abs(st.x - x) + Math.abs(st.y - y) === 1;

/** Walks the visitor to the nearest stand that passes the test. False if none can be reached. */
function goToShop(s: State, v: Visitor, want: (kind: ShopId) => boolean): boolean {
  const list = s.stands.filter(st => want(st.kind));
  if (!list.length) return false;
  const r = routeTo(s, Math.round(v.x), Math.round(v.y), (x, y) => list.some(st => nextTo(st, x, y)));
  if (!r) return false;
  const [ex, ey] = r.length ? r[r.length - 1] : [Math.round(v.x), Math.round(v.y)];
  v.target = list.find(st => nextTo(st, ex, ey))!.id;
  v.goal = 'shop';
  v.route = r;
  v.mode = 'walk';
  return true;
}

function choose(s: State, v: Visitor): void {
  if (s.event?.kind === 'rain') return leave(s, v); // nobody stays out in the rain
  if (!v.drank && v.age >= T.thirstyAt) {
    // Thirst needs a drink.
    setBubble(v, '🥤');
    if (goToShop(s, v, k => SHOPS[k].need === 'drink')) return;
    return leave(s, v);
  }
  if (v.age >= T.maxAge) return leave(s, v);
  // Between habitats, a visitor stops for a treat or an activity not yet tried.
  // The kind is picked at random, so a ride across the zoo gets visitors too.
  if (v.fresh && v.stops.length < T.stopsMax) {
    const kinds = [...new Set(s.stands.map(st => st.kind))].filter(k => SHOPS[k].need !== 'drink' && !v.stops.includes(k));
    while (kinds.length) {
      const [pick] = kinds.splice(Math.floor(rnd(s) * kinds.length), 1);
      if (goToShop(s, v, k => k === pick)) return;
    }
  }
  const reach = reachableHabitats(s);
  if (!reach.length) return leave(s, v);
  const unseen = reach.filter(h => !v.seen.includes(h.id));
  const pool = unseen.length ? unseen : reach;
  const h = pool[Math.floor(rnd(s) * pool.length)];
  const r = routeTo(s, Math.round(v.x), Math.round(v.y), (x, y) => adjacent(h, x, y));
  if (!r) return leave(s, v);
  v.goal = 'hab';
  v.target = h.id;
  v.route = r;
  v.mode = 'walk';
}

function star(s: State, v: Visitor, sound: string): void {
  s.stars++;
  addFx(s, v.x, v.y - 0.8, '⭐');
  emit(s, sound);
}

function arrive(s: State, v: Visitor): void {
  if (v.goal === 'exit') {
    v.mode = 'gone';
  } else if (v.goal === 'shop') {
    const st = s.stands.find(st => st.id === v.target);
    v.fresh = false;
    if (!st) return choose(s, v); // it was smashed on the way
    const shop = SHOPS[st.kind];
    v.mode = 'drink';
    v.wait = shop.secs;
    if (shop.need === 'drink') {
      v.drank = true;
      v.seen = []; // a drink refreshes the visitor for a second round of wows
    } else {
      // A treat or an activity: one star, once per kind for each visitor.
      v.stops.push(st.kind);
      setBubble(v, shop.bubble);
      star(s, v, shop.need);
    }
  } else {
    v.mode = 'view';
    v.wait = T.viewSecs;
    v.fresh = true;
    const h = s.habitats.find(h => h.id === v.target);
    if (h && !v.seen.includes(h.id)) {
      v.seen.push(h.id);
      // One visitor can only be wowed so many times; a drink buys one more.
      if (wowWorthy(h) && v.wows < T.wowsMax + (v.drank ? T.wowsAfterDrink : 0)) {
        v.wows++;
        setBubble(v, '🤩');
        s.wows++;
        star(s, v, 'wow');
        // A wow is worth T.wowStars, plus a bonus when a decoration is nearby.
        const cute = h.animals.some(a => isBaby(s, a)); // visitors love a baby
        if (cute) setBubble(v, 'aww');
        const more = T.wowStars - 1 + (boosted(s, h) ? T.decorBonus : 0) + (cute ? T.babyBonus : 0);
        s.stars += more;
        for (let i = 1; i <= more; i++) addFx(s, v.x + 0.4 * i, v.y - 0.8 + 0.15 * i, '⭐');
      }
    }
  }
}

function spawn(s: State): void {
  if (s.visitors.length >= T.maxDrawn) {
    s.extras.push(T.extraStay);
    return;
  }
  const v: Visitor = {
    id: s.nextId++, x: GATE.x, y: GATE.y, route: [], mode: 'walk', goal: 'hab', target: 0,
    wait: 0, age: 0, seen: [], drank: false, stops: [], fresh: false, wows: 0, bubble: null, bubbleT: 0,
  };
  s.visitors.push(v);
  if (!reachableHabitats(s).length) {
    v.mode = 'lost';
    v.wait = T.lostSecs;
    setBubble(v, '❓');
  } else {
    choose(s, v);
  }
}

function stepVisitor(s: State, v: Visitor, dt: number): void {
  v.age += dt;
  if (v.bubbleT > 0 && (v.bubbleT -= dt) <= 0) v.bubble = null;
  if (v.mode === 'walk') {
    if (!v.route.length) return arrive(s, v);
    const [nx, ny] = v.route[0];
    if (!walkable(s, nx, ny)) return leave(s, v); // the path ahead was removed
    const hurry = s.event?.kind === 'rain' ? T.rainRun : 1;
    const dx = nx - v.x, dy = ny - v.y, d = Math.hypot(dx, dy), m = T.visitorSpeed * hurry * dt;
    if (d <= m) {
      v.x = nx;
      v.y = ny;
      v.route.shift();
    } else {
      v.x += (dx / d) * m;
      v.y += (dy / d) * m;
    }
  } else if (v.mode !== 'gone' && (v.wait -= dt) <= 0) {
    if (v.mode === 'lost') v.mode = 'gone';
    else choose(s, v);
  }
}

function stepVets(s: State, dt: number): void {
  for (let i = s.vets.length - 1; i >= 0; i--) {
    const v = s.vets[i];
    const h = s.habitats.find(h => h.id === v.habId);
    if (!h) {
      s.vets.splice(i, 1);
      continue;
    }
    const tx = h.x + 1.5, ty = h.y + 1.5;
    const dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
    if (d > 0.05) {
      const m = Math.min(d, T.vetSpeed * dt);
      v.x += (dx / d) * m;
      v.y += (dy / d) * m;
      continue;
    }
    if (v.animalId == null) {
      const a = h.animals.find(a => a.status === 'sick') ?? h.animals.find(a => a.status === 'dead');
      if (!a) {
        s.vets.splice(i, 1);
        continue;
      }
      v.animalId = a.id;
      v.left = a.status === 'sick' ? T.healSecs : T.reviveSecs;
      continue;
    }
    v.left -= dt;
    if (v.left <= 0) {
      const a = h.animals.find(a => a.id === v.animalId);
      if (a) {
        a.status = 'ok';
        a.zero = 0;
        a.sick = 0;
        a.boost = T.boostSecs;
        addFx(s, tx, ty - 0.5, '💖');
        emit(s, 'heal');
      }
      v.animalId = null;
    }
  }
}

/** True while the habitat has a job for this kind of keeper. */
function needsKeeper(s: State, h: Habitat, role: Keeper['role']): boolean {
  if (role === 'scoop') return h.poops.length > 0;
  if (role === 'ranger') return !!rangerPick(s, h);
  if (role === 'wash') return h.animals.some(a => a.muddy);
  if (!h.animals.some(a => a.status !== 'dead')) return false;
  return (!!h.food && h.bowl < T.feedBelow) || h.water < T.feedBelow;
}

/** How badly a habitat needs a keeper; the biggest number is seen to first. */
function urgency(h: Habitat, role: Keeper['role']): number {
  if (role === 'scoop') return h.poops.length;
  if (role === 'wash') return h.animals.filter(a => a.muddy).length;
  if (role === 'ranger') return h.animals.length;
  return -Math.min(h.food ? h.bowl : Infinity, h.water);
}

function stepStaff(s: State, dt: number): void {
  // Keepers arrive as the zoo grows, and stay even if it later shrinks.
  const want = {
    scoop: Math.min(T.keeperMax, Math.floor(s.habitats.length / T.keeperAt)),
    feed: Math.min(T.feederMax, Math.floor(s.habitats.length / T.feederAt)),
    wash: Math.min(T.groomerMax, Math.floor(s.habitats.length / T.groomerAt)),
    ranger: Math.min(T.rangerMax, Math.floor(s.habitats.length / T.rangerAt)),
  };
  for (const role of ['scoop', 'feed', 'wash', 'ranger'] as const) {
    if (s.staff.filter(k => k.role === role).length < want[role]) {
      s.staff.push({ role, x: GATE.x, y: GATE.y, habId: 0, px: 0, py: 0, wait: 0 });
      addFx(s, GATE.x, GATE.y - 1, '🎉');
      emit(s, 'unlock');
    }
  }

  for (const k of s.staff) {
    let h = s.habitats.find(h => h.id === k.habId);
    const stillThere = h && needsKeeper(s, h, k.role) && (k.role !== 'scoop' || h.poops.some(p => p.x === k.px && p.y === k.py));
    if (!h || !stillThere) {
      // Pick the habitat that needs her most and that no colleague is already heading to.
      const taken = new Set(s.staff.filter(o => o !== k && o.role === k.role).map(o => o.habId));
      h = undefined;
      for (const c of s.habitats) {
        if (taken.has(c.id) || !needsKeeper(s, c, k.role)) continue;
        if (!h || urgency(c, k.role) > urgency(h, k.role)) h = c;
      }
      k.wait = 0;
      if (!h) {
        k.habId = 0;
        continue;
      }
      k.habId = h.id;
      // The bowl sits at offset (0, 3) with the trough just above it; a groomer works in the middle.
      k.px = k.role === 'scoop' ? h.poops[0].x : k.role === 'feed' ? 0 : 1.5;
      k.py = k.role === 'scoop' ? h.poops[0].y : k.role === 'feed' ? 3 : 1.5;
    }
    const tx = h.x + k.px, ty = h.y + k.py;
    const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
    if (d > 0.05) {
      const m = Math.min(d, T.keeperSpeed * dt);
      k.x += (dx / d) * m;
      k.y += (dy / d) * m;
      k.wait = T.keeperScoop;
      continue;
    }
    if ((k.wait -= dt) > 0) continue;
    if (k.role === 'scoop') {
      scoop(s, h.id, k.px, k.py);
    } else if (k.role === 'feed') {
      if (h.bowl < T.feedBelow) refill(s, h.id);
      if (h.water < T.feedBelow) water(s, h.id);
    } else if (k.role === 'wash') {
      const a = h.animals.find(a => a.muddy);
      if (a) scrub(s, h.id, a.id, 1, false);
    } else {
      const a = rangerPick(s, h);
      if (a) {
        const stars = Math.max(1, Math.round(releasePrize(s, a) * T.rangerShare));
        s.farewell = { name: a.name ?? '', species: a.species, stars, t: T.farewellSecs };
        sendOff(s, h, a, stars);
      }
    }
    addFx(s, tx, ty, k.role === 'feed' ? '💕' : '✨');
    k.habId = 0;
  }
}

function checkGoal(s: State): void {
  const g = GOALS[s.goal];
  const p = goalProgress(s);
  if (!g || !p || p[0] < p[1]) return;
  s.stars += g.stars;
  addFx(s, GATE.x, GATE.y - 1, '🎉');
  emit(s, 'goal');
  s.goal++;
  s.goalBase = s.wows;
}

/** Star counts at which something new unlocks. */
const THRESHOLDS = [...Object.values(SPECIES), ...Object.values(SHOPS), ...Object.values(DECOR), ...Object.values(GEAR)].map(o => o.unlock)
  .concat(PLOTS.map(p => p.stars)).filter(n => n > 0);

function startEvent(s: State): void {
  const kinds: ZooEvent['kind'][] = ['monkey', 'trip', 'rain', 'heat'];
  const kind = kinds[Math.floor(rnd(s) * kinds.length)];
  const total = { monkey: T.monkeySecs, rain: T.rainSecs, trip: T.tripSecs, heat: T.heatSecs }[kind];
  s.event = { kind, left: total, total, x: GATE.x, y: GATE.y - 1, tx: GATE.x, ty: GATE.y - 1 };
  emit(s, kind);
  if (kind === 'rain') {
    // Rain washes the zoo out: everyone heads for the gate, counted crowd included.
    s.extras = [];
    for (const v of s.visitors) {
      if (v.mode === 'gone' || v.goal === 'exit') continue;
      leave(s, v);
      if ((v.mode as Visitor['mode']) !== 'gone') setBubble(v, '☔'); // leave() may have removed them
    }
    // Animals caught in the rain without a cover get muddy.
    for (const h of s.habitats) {
      if (h.gear.includes('cover')) continue;
      for (const a of h.animals) if (canRelease(s, a)) a.muddy = true;
    }
  }
}

function stepEvent(s: State, dt: number): void {
  const e = s.event;
  if (!e) {
    if (totalHearts(s) > 0 && (s.eventT -= dt) <= 0) startEvent(s);
    return;
  }
  e.left -= dt;
  if (e.kind === 'monkey') {
    const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy), m = T.monkeySpeed * dt;
    if (d <= m) {
      const b = bounds(s);
      e.tx = b.x0 + Math.floor(rnd(s) * (b.x1 - b.x0 + 1));
      e.ty = b.y0 + Math.floor(rnd(s) * (b.y1 - b.y0 + 1));
    } else {
      e.x += (dx / d) * m;
      e.y += (dy / d) * m;
    }
  }
  if (e.left <= 0) {
    s.event = null;
    s.eventT = T.eventEvery + rnd(s) * T.eventJitter;
  }
}

/** Babies asking for care right now, across the zoo. Recounted at the start of every step. */
let asking = 0;

/** A name from the list, avoiding ones already used in the same habitat where it can. */
function pickName(s: State, h: Habitat): string {
  const used = new Set(h.animals.map(a => a.name));
  const free = ANIMAL_NAMES.filter(n => !used.has(n));
  const pool = free.length ? free : ANIMAL_NAMES;
  return pool[Math.floor(rnd(s) * pool.length)];
}

/** Turns an egg or a newborn into a named baby and announces it. */
function welcome(s: State, h: Habitat, a: Animal): void {
  delete a.egg;
  a.born = s.time;
  a.name = pickName(s, h);
  if (rnd(s) < T.rareChance) {
    a.rare = true;
    if (!s.rares.includes(a.species)) s.rares.push(a.species);
  }
  a.careT = T.careFirst;
  s.babyCount++;
  if (!s.babies.includes(a.species)) s.babies.push(a.species);
  s.news = { habId: h.id, animalId: a.id, t: T.newsSecs };
  addFx(s, h.x + 1.5, h.y + 1.5, a.rare ? '✨' : '💕');
  emit(s, a.rare ? 'rare' : 'baby');
}

/** Young: the wait for a family, eggs warming in the nest, and babies asking for care. */
function stepFamily(s: State, h: Habitat, species: SpeciesId, dt: number): void {
  const sp = SPECIES[species];
  // A little mud does not put a family off, so this looks at the habitat's hearts, not each animal's.
  const happy = baseHearts(h) === 3;
  const grown = h.animals.filter(a => happy && a.status === 'ok' && a.egg == null && !isBaby(s, a)).length;
  const nesting = h.animals.some(a => a.egg != null);
  // Two grown animals that both hold three hearts, with room and no eggs already waiting.
  // Young only arrive while there is room for them, so a family never crowds its own habitat.
  const room = T.crowdAt - h.animals.filter(a => a.status !== 'dead').length;
  if (grown >= 2 && !nesting && room > 0) {
    h.loveT += dt;
    if (h.loveT >= sp.wait) {
      h.loveT = 0;
      const [lo, hi] = sp.litter;
      const n = Math.min(room, lo + Math.floor(rnd(s) * (hi - lo + 1)));
      for (let i = 0; i < n; i++) {
        const a: Animal = { id: s.nextId++, species, status: 'ok', zero: 0, sick: 0, boost: 0 };
        h.animals.push(a);
        if (sp.young === 'egg') a.egg = sp.hatch;
        else welcome(s, h, a);
      }
      if (sp.young === 'egg') {
        addFx(s, h.x + 1.5, h.y + 0.8, '🥚');
        emit(s, 'egg');
      }
    }
  } else if (!h.hot) {
    h.loveT = 0; // a heat wave only pauses the wait; any other lapse starts it over
  }

  const warm = baseHearts(h) >= T.hatchHearts;
  for (const a of h.animals) {
    if (a.egg != null) {
      if (warm && (a.egg -= dt) <= 0) welcome(s, h, a);
    } else if (isBaby(s, a) && a.status === 'ok') {
      // Now and then a baby asks for care. Nothing bad happens if nobody comes.
      if ((a.want ?? 0) > 0) {
        if ((a.want! -= dt) <= 0) a.careT = T.careEvery * (0.7 + 0.6 * rnd(s));
      } else if ((a.careT = (a.careT ?? T.careFirst) - dt) <= 0) {
        // Only a couple of babies ask at once, so care stays a treat and not a flood.
        if (asking < T.careAtOnce) {
          asking++;
          a.want = T.careWait;
        } else {
          a.careT = 5;
        }
      }
    } else if (a.want) {
      a.want = 0; // grown up
    }
  }
}

/** Advances the whole zoo by one fixed step. */
export function step(s: State): void {
  const dt = T.step;
  s.time += dt;

  const treating = new Set<number>();
  for (const v of s.vets) if (v.animalId != null) treating.add(v.animalId);
  asking = 0;
  for (const h of s.habitats) for (const a of h.animals) if ((a.want ?? 0) > 0) asking++;

  for (const h of s.habitats) {
    if (h.hits > 0 && (h.hitT -= dt) <= 0) h.hits = 0;
    h.hot = s.event?.kind === 'heat' && !h.gear.includes('sprinkler');
    if (h.animals.some(a => a.status !== 'dead')) {
      h.bowl = Math.max(0, h.bowl - dt);
      h.water = Math.max(0, h.water - dt * (h.hot ? T.heatDrain : 1));
      // Now and then one more grown animal gets muddy.
      if ((h.mudT -= dt) <= 0) {
        h.mudT = T.mudAfter * (0.7 + 0.6 * rnd(s));
        const clean = h.animals.filter(a => canRelease(s, a) && !a.muddy);
        if (clean.length) clean[Math.floor(rnd(s) * clean.length)].muddy = true;
      }
      h.poopT += dt;
      if (h.poopT >= T.poopEvery) {
        h.poopT = 0;
        addPoop(s, h);
      }
    }
    for (const a of h.animals) {
      if (a.egg != null || isBaby(s, a)) continue; // eggs and babies cannot get sick
      if (treating.has(a.id)) continue; // the clock stops while the Vet works
      if (a.status === 'ok') {
        a.boost = Math.max(0, a.boost - dt);
        if (hearts(h, a) === 0) {
          a.zero += dt;
          if (a.zero >= T.sickAfter) {
            a.status = 'sick';
            a.sick = 0;
            emit(s, 'sick');
          }
        } else {
          a.zero = 0;
        }
      } else if (a.status === 'sick') {
        a.sick += dt;
        if (a.sick >= T.dieAfter) {
          a.status = 'dead';
          emit(s, 'dead');
        }
      }
    }

    // Stickers: the first time a species reaches three hearts.
    const first = h.animals[0];
    if (first && baseHearts(h) === 3 && !s.journal.includes(first.species) && h.animals.some(a => a.status === 'ok')) {
      s.journal.push(first.species);
      addFx(s, h.x + 1.5, h.y + 0.6, 'book');
      emit(s, 'sticker');
    }
    if (first) stepFamily(s, h, first.species, dt);
  }

  stepVets(s, dt);
  stepStaff(s, dt);

  s.spawnT -= dt;
  if (s.event?.kind === 'rain') {
    s.spawnT = Math.max(s.spawnT, 1); // nobody comes until the rain stops
  } else if (s.spawnT <= 0) {
    spawn(s);
    s.spawnT = Math.max(T.spawnMin, T.spawnBase - T.spawnPerHeart * totalHearts(s))
      * (s.event?.kind === 'trip' ? T.tripRate : 1);
  }
  for (const v of s.visitors) stepVisitor(s, v, dt);
  if (s.visitors.some(v => v.mode === 'gone')) s.visitors = s.visitors.filter(v => v.mode !== 'gone');

  for (let i = s.extras.length - 1; i >= 0; i--) {
    if ((s.extras[i] -= dt) > 0) continue;
    s.extras.splice(i, 1);
    if (reachableHabitats(s).some(wowWorthy)) {
      s.stars += T.wowStars;
      s.wows++;
    }
  }

  if (s.news && (s.news.t -= dt) <= 0) s.news = null;
  if (s.farewell && (s.farewell.t -= dt) <= 0) s.farewell = null;
  checkGoal(s);
  stepEvent(s, dt);

  if (s.stars !== s.seenStars) {
    if (THRESHOLDS.some(n => n > s.seenStars && n <= s.stars)) {
      addFx(s, GATE.x, GATE.y - 2, '🎉');
      emit(s, 'unlock');
    }
    s.seenStars = s.stars;
  }

  for (const f of s.fx) f.t -= dt;
  if (s.fx.length && s.fx[0].t <= 0) s.fx = s.fx.filter(f => f.t > 0);
}

// ------------------------------------------------------------------- save

const SAVE_VERSION = 3;

export function exportSave(s: State): string {
  return JSON.stringify({ version: SAVE_VERSION, state: s });
}

/** Reads a save string. Older versions are migrated here, never wiped. */
export function importSave(raw: string): State | null {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.state) return null;
    const st = data.state as State;
    if (!Array.isArray(st.habitats) || typeof st.stars !== 'number') return null;
    if (![1, 2, SAVE_VERSION].includes(data.version)) return null;
    // newState() supplies every field added since the save was written (version 1
    // had no journal, events, or sound setting; version 2 had no decorations).
    const s: State = { ...newState(st.seed), ...st };
    for (const st of s.stands) st.kind = st.kind ?? 'drink'; // every stand was a drink stand once
    const old = st as State & { keeper?: Omit<Keeper, 'role'> | null };
    if (old.keeper) s.staff = [{ role: 'scoop', ...old.keeper }]; // the single zookeeper of earlier saves
    delete (s as State & { keeper?: unknown }).keeper;
    for (const p of s.visitors) {
      p.wows = p.wows ?? 0;
      p.stops = p.stops ?? [];
      p.fresh = p.fresh ?? false;
      if ((p.goal as string) === 'stand') p.goal = 'shop';
    }
    // Zoos from before the cards: species already kept or in the journal count as met.
    if (!Array.isArray(st.met)) {
      s.met = [...new Set([...s.journal, ...s.habitats.flatMap(h => h.animals.map(a => a.species))])];
    }
    for (const h of s.habitats) {
      // Animals from before every animal had a name get one now.
      for (const a of h.animals) if (!a.name && a.egg == null) a.name = ANIMAL_NAMES[a.id % ANIMAL_NAMES.length];
      h.loveT = h.loveT ?? 0;
      h.water = h.water ?? T.waterSecs; // saves from before troughs start with a full one
      h.mudT = h.mudT ?? T.mudAfter;
      h.gear = h.gear ?? [];
      h.hot = h.hot ?? false;
      h.ranger = h.ranger ?? false;
      h.hits = h.hits ?? 0;
      h.name = h.name ?? '';
      h.hitT = h.hitT ?? 0;
    }
    if (data.version === 1) s.seenStars = s.stars; // no fanfare for unlocks already earned
    s.events = [];
    return s;
  } catch {
    return null;
  }
}
