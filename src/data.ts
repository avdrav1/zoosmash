// All tuning numbers and content live here. Change the game by editing this file.

export type Biome = 'grass' | 'sand' | 'ice' | 'water';

/** Timings are in seconds of play. Distances are in tiles. */
export const T = {
  step: 0.1, // simulation step

  mapW: 30,
  mapH: 30,
  /** Unlocked starting area, inclusive tile bounds (12 x 10). */
  start: { x0: 9, y0: 20, x1: 20, y1: 29 },

  habSize: 4,
  habMax: 4, // animals per habitat

  bowlSecs: 120, // a full bowl lasts this long
  poopEvery: 60,
  poopMax: 6,
  poopPenaltyAt: 3, // this many poops removes one heart

  sickAfter: 120, // seconds at zero hearts before an animal gets sick
  dieAfter: 180, // seconds sick before an animal dies
  healSecs: 10,
  reviveSecs: 30,
  boostSecs: 120, // a treated animal keeps at least one heart this long
  vetSpeed: 3,

  visitorSpeed: 1.5,
  viewSecs: 4,
  drinkSecs: 3,
  lostSecs: 4,
  thirstyAt: 60,
  maxAge: 120,
  bubbleSecs: 3,
  wowHearts: 2, // hearts an animal needs to earn a wow

  spawnBase: 20, // seconds between visitors with zero hearts in the zoo
  spawnPerHeart: 1.5, // seconds faster per heart
  spawnMin: 3,
  maxDrawn: 40, // visitors beyond this are only counted
  extraStay: 45,
};

/** The entrance gate. It counts as a path tile and cannot be built on. */
export const GATE = { x: 14, y: 29 };

export const BIOMES: Record<Biome, { color: string; unlock: number }> = {
  grass: { color: '#6fc24f', unlock: 0 },
  sand: { color: '#ecd28a', unlock: 10 },
  ice: { color: '#d9f1ff', unlock: 25 },
  water: { color: '#6ec3f0', unlock: 45 },
};

export type FoodId = 'hay' | 'leaves' | 'meat';
export type ItemId = 'tree' | 'rock';
export type SpeciesId = 'zebra' | 'giraffe' | 'lion';

export const FOODS: Record<FoodId, { icon: string; unlock: number }> = {
  hay: { icon: '🌾', unlock: 0 },
  leaves: { icon: '🌿', unlock: 0 },
  meat: { icon: '🍖', unlock: 5 },
};

export const ITEMS: Record<ItemId, { icon: string; unlock: number }> = {
  tree: { icon: '🌳', unlock: 0 },
  rock: { icon: '⛰️', unlock: 5 },
};

export interface SpeciesDef {
  icon: string;
  biome: Biome;
  food: FoodId;
  /** 'buddy' means a second animal of the same species. */
  friend: 'buddy' | ItemId;
  /** Lifetime stars needed. */
  unlock: number;
}

/** First playable roster. Sand, ice, and water species arrive in milestone 7. */
export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  zebra: { icon: '🦓', biome: 'grass', food: 'hay', friend: 'buddy', unlock: 0 },
  giraffe: { icon: '🦒', biome: 'grass', food: 'leaves', friend: 'tree', unlock: 0 },
  lion: { icon: '🦁', biome: 'grass', food: 'meat', friend: 'rock', unlock: 5 },
};

export type Goal =
  | { id: string; kind: 'hearts'; species: SpeciesId; n: number; stars: number }
  | { id: string; kind: 'wows'; n: number; stars: number }
  | { id: string; kind: 'stand'; n: number; stars: number };

export const GOALS: Goal[] = [
  { id: 'zebra3', kind: 'hearts', species: 'zebra', n: 3, stars: 2 },
  { id: 'wow3', kind: 'wows', n: 3, stars: 2 },
  { id: 'giraffe3', kind: 'hearts', species: 'giraffe', n: 3, stars: 2 },
  { id: 'stand', kind: 'stand', n: 1, stars: 1 },
  { id: 'lion3', kind: 'hearts', species: 'lion', n: 3, stars: 3 },
];
