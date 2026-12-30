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

  babyAfter: 180, // seconds two animals must both hold three hearts
  babyGrow: 300, // seconds a baby stays small
  itemMax: 2, // toys per habitat

  nameMax: 14, // letters in a habitat name

  stopsMax: 2, // treats and activities one visitor enjoys per visit

  keeperAt: 3, // habitats built before the zookeeper arrives to scoop poop
  keeperSpeed: 2.5,
  keeperScoop: 0.8, // seconds to scoop one poop

  smashHits: 3, // hits to knock down a habitat
  smashReset: 4, // seconds before a cracked habitat mends
  decorRange: 2, // tiles from a habitat's edge within which a decoration counts

  firstEvent: 150,
  eventEvery: 200, // seconds between events, plus up to eventJitter
  eventJitter: 100,
  monkeySecs: 40,
  monkeySpeed: 2.5,
  monkeyStars: 2,
  rainSecs: 30,
  tripSecs: 60,
  tripRate: 0.5, // spawn interval multiplier during a school trip
};

/** The zoo grows as lifetime stars pass each number. Bounds are inclusive tiles. */
export const PLOTS = [
  { stars: 0, ...T.start },
  { stars: 10, x0: 5, y0: 20, x1: 24, y1: 29 },
  { stars: 25, x0: 5, y0: 14, x1: 24, y1: 29 },
  { stars: 45, x0: 0, y0: 8, x1: 29, y1: 29 },
  { stars: 70, x0: 0, y0: 0, x1: 29, y1: 29 },
];

/** Names the dice button offers, so a habitat can be named without typing. */
export const NAMES = [
  'Stripe Town', 'Sunny Hill', 'Splash Bay', 'Snack Shack', 'Cozy Corner', 'Wild Woods', 'Roar Rock',
  'Tall Tales', 'Happy Hollow', 'Mud Club', 'Zoomies', 'Cloud Nine', 'Wiggle Park', 'Pebble Beach',
  'Banana Bend', 'The Den', 'Nap Nook', 'Tumble Yard', 'Bubble Cove', 'Star Meadow',
];

/** The entrance gate. It counts as a path tile and cannot be built on. */
export const GATE = { x: 14, y: 29 };

export const BIOMES: Record<Biome, { color: string; unlock: number }> = {
  grass: { color: '#6fc24f', unlock: 0 },
  sand: { color: '#ecd28a', unlock: 10 },
  ice: { color: '#d9f1ff', unlock: 25 },
  water: { color: '#6ec3f0', unlock: 45 },
};

export type FoodId = 'hay' | 'leaves' | 'meat' | 'bugs' | 'fish' | 'fruit' | 'shrimp' | 'bamboo' | 'egg';
export type ItemId = 'tree' | 'rock' | 'tunnel' | 'ball' | 'slide' | 'swing' | 'pool' | 'log';
export type DecorId = 'bench' | 'flowers' | 'pine' | 'lamp' | 'flag' | 'fountain';
export type SpeciesId = 'zebra' | 'giraffe' | 'lion' | 'meerkat' | 'camel' | 'penguin' | 'polarbear' | 'otter'
  | 'monkey' | 'elephant' | 'flamingo' | 'crocodile' | 'panda'
  | 'tortoise' | 'chameleon' | 'snake' | 'komodo';

export const FOODS: Record<FoodId, { icon: string; unlock: number }> = {
  hay: { icon: '🌾', unlock: 0 },
  leaves: { icon: '🌿', unlock: 0 },
  meat: { icon: '🍖', unlock: 5 },
  bugs: { icon: '🐞', unlock: 10 },
  fish: { icon: '🐟', unlock: 25 },
  fruit: { icon: '🍌', unlock: 12 },
  shrimp: { icon: '🦐', unlock: 55 },
  bamboo: { icon: 'bamboo', unlock: 80 },
  egg: { icon: '🥚', unlock: 30 },
};

export const ITEMS: Record<ItemId, { icon: string; unlock: number }> = {
  tree: { icon: '🌳', unlock: 0 },
  rock: { icon: '⛰️', unlock: 5 },
  tunnel: { icon: 'tunnel', unlock: 10 },
  ball: { icon: 'ball', unlock: 35 },
  slide: { icon: 'slide', unlock: 45 },
  swing: { icon: 'swing', unlock: 12 },
  pool: { icon: 'pool', unlock: 20 },
  log: { icon: 'log', unlock: 30 },
};

export type ShopId = 'drink' | 'icecream' | 'snack' | 'gift' | 'playground' | 'facepaint' | 'carousel' | 'bouncy';

/**
 * Stores and activities, one tile each. A drink quenches thirst. Treats and
 * fun are stops a visitor makes between habitats; each one earns a star.
 */
export const SHOPS: Record<ShopId, { icon: string; unlock: number; need: 'drink' | 'treat' | 'fun'; bubble: string; secs: number }> = {
  drink: { icon: 'stand', unlock: 0, need: 'drink', bubble: '🥤', secs: 3 },
  icecream: { icon: 'icecream', unlock: 6, need: 'treat', bubble: 'cone', secs: 3 },
  playground: { icon: 'playground', unlock: 9, need: 'fun', bubble: 'yay', secs: 5 },
  snack: { icon: 'snack', unlock: 14, need: 'treat', bubble: 'popcorn', secs: 3 },
  facepaint: { icon: 'facepaint', unlock: 18, need: 'fun', bubble: 'yay', secs: 4 },
  gift: { icon: 'gift', unlock: 22, need: 'treat', bubble: 'balloon', secs: 3 },
  carousel: { icon: 'carousel', unlock: 28, need: 'fun', bubble: 'yay', secs: 6 },
  bouncy: { icon: 'bouncy', unlock: 40, need: 'fun', bubble: 'yay', secs: 6 },
};

/** Decorations sit on one tile. One near a habitat doubles the stars from its wows. */
export const DECOR: Record<DecorId, { icon: string; unlock: number }> = {
  bench: { icon: 'bench', unlock: 0 },
  flowers: { icon: 'flowers', unlock: 0 },
  pine: { icon: 'pine', unlock: 3 },
  lamp: { icon: 'lamp', unlock: 8 },
  flag: { icon: 'flag', unlock: 15 },
  fountain: { icon: 'fountain', unlock: 30 },
};

export interface SpeciesDef {
  name: string;
  icon: string;
  biome: Biome;
  food: FoodId;
  /** 'buddy' means a second animal of the same species. */
  friend: 'buddy' | ItemId;
  /** Lifetime stars needed. */
  unlock: number;
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  zebra: { name: 'Zebra', icon: '🦓', biome: 'grass', food: 'hay', friend: 'buddy', unlock: 0 },
  giraffe: { name: 'Giraffe', icon: '🦒', biome: 'grass', food: 'leaves', friend: 'tree', unlock: 0 },
  lion: { name: 'Lion', icon: '🦁', biome: 'grass', food: 'meat', friend: 'rock', unlock: 5 },
  meerkat: { name: 'Meerkat', icon: 'meerkat', biome: 'sand', food: 'bugs', friend: 'tunnel', unlock: 10 },
  camel: { name: 'Camel', icon: '🐫', biome: 'sand', food: 'hay', friend: 'buddy', unlock: 15 },
  penguin: { name: 'Penguin', icon: '🐧', biome: 'ice', food: 'fish', friend: 'buddy', unlock: 25 },
  polarbear: { name: 'Polar bear', icon: '🐻‍❄️', biome: 'ice', food: 'fish', friend: 'ball', unlock: 35 },
  otter: { name: 'Otter', icon: '🦦', biome: 'water', food: 'fish', friend: 'slide', unlock: 45 },
  monkey: { name: 'Monkey', icon: '🐒', biome: 'grass', food: 'fruit', friend: 'swing', unlock: 12 },
  elephant: { name: 'Elephant', icon: '🐘', biome: 'grass', food: 'hay', friend: 'pool', unlock: 20 },
  flamingo: { name: 'Flamingo', icon: '🦩', biome: 'water', food: 'shrimp', friend: 'buddy', unlock: 55 },
  crocodile: { name: 'Crocodile', icon: '🐊', biome: 'water', food: 'meat', friend: 'rock', unlock: 65 },
  panda: { name: 'Panda', icon: '🐼', biome: 'grass', food: 'bamboo', friend: 'ball', unlock: 80 },
  // Reptiles. The crocodile above is one too.
  tortoise: { name: 'Tortoise', icon: '🐢', biome: 'sand', food: 'leaves', friend: 'buddy', unlock: 13 },
  chameleon: { name: 'Chameleon', icon: '🦎', biome: 'grass', food: 'bugs', friend: 'tree', unlock: 18 },
  snake: { name: 'Snake', icon: '🐍', biome: 'sand', food: 'egg', friend: 'log', unlock: 30 },
  komodo: { name: 'Komodo dragon', icon: 'komodo', biome: 'sand', food: 'meat', friend: 'pool', unlock: 60 },
};

export type Goal =
  | { id: string; kind: 'hearts'; species: SpeciesId; n: number; stars: number }
  | { id: string; kind: 'wows'; n: number; stars: number }
  | { id: string; kind: 'stand'; n: number; stars: number }
  | { id: string; kind: 'decor'; n: number; stars: number };

export const GOALS: Goal[] = [
  { id: 'zebra3', kind: 'hearts', species: 'zebra', n: 3, stars: 2 },
  { id: 'wow3', kind: 'wows', n: 3, stars: 2 },
  { id: 'giraffe3', kind: 'hearts', species: 'giraffe', n: 3, stars: 2 },
  { id: 'stand', kind: 'stand', n: 1, stars: 1 },
  { id: 'lion3', kind: 'hearts', species: 'lion', n: 3, stars: 3 },
  { id: 'wow5', kind: 'wows', n: 5, stars: 2 },
  { id: 'meerkat3', kind: 'hearts', species: 'meerkat', n: 3, stars: 3 },
  { id: 'camel3', kind: 'hearts', species: 'camel', n: 3, stars: 3 },
  { id: 'wow10', kind: 'wows', n: 10, stars: 3 },
  { id: 'penguin3', kind: 'hearts', species: 'penguin', n: 3, stars: 4 },
  { id: 'polarbear3', kind: 'hearts', species: 'polarbear', n: 3, stars: 4 },
  { id: 'otter3', kind: 'hearts', species: 'otter', n: 3, stars: 5 },
  // New cards go at the end: saves store the card's position in this list.
  { id: 'decor3', kind: 'decor', n: 3, stars: 2 },
  { id: 'monkey3', kind: 'hearts', species: 'monkey', n: 3, stars: 3 },
  { id: 'elephant3', kind: 'hearts', species: 'elephant', n: 3, stars: 3 },
  { id: 'flamingo3', kind: 'hearts', species: 'flamingo', n: 3, stars: 5 },
  { id: 'crocodile3', kind: 'hearts', species: 'crocodile', n: 3, stars: 5 },
  { id: 'panda3', kind: 'hearts', species: 'panda', n: 3, stars: 6 },
  { id: 'tortoise3', kind: 'hearts', species: 'tortoise', n: 3, stars: 3 },
  { id: 'chameleon3', kind: 'hearts', species: 'chameleon', n: 3, stars: 3 },
  { id: 'snake3', kind: 'hearts', species: 'snake', n: 3, stars: 4 },
  { id: 'komodo3', kind: 'hearts', species: 'komodo', n: 3, stars: 5 },
  { id: 'shops3', kind: 'stand', n: 3, stars: 3 },
  { id: 'shops6', kind: 'stand', n: 6, stars: 4 },
];
