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
  habMax: 6, // animals per habitat, eggs included

  bowlSecs: 120, // a full bowl lasts this long
  poopEvery: 60,
  poopMax: 6,
  poopPenaltyAt: 3, // this many poops removes one heart

  waterSecs: 240, // a full water trough lasts this long; a dry one removes one heart
  crowdAt: 4, // more hatched animals than this in one habitat removes one heart
  mudAfter: 200, // seconds before one more animal in a habitat gets muddy, give or take
  scrubTaps: 3, // taps, or a short rub, to wash one muddy animal
  washStars: 1, // stars for washing an animal yourself
  quizStars: 3, // at least this many for a right answer on a "Meet the animal" card
  quizShare: 0.03, // or this share of the animal's unlock price, if that is more
  wildAfter: 300, // seconds an animal must live in the zoo before its release earns stars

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
  wowStars: 2, // stars for a wow
  decorBonus: 1, // extra stars when a decoration is near the habitat
  wowsMax: 3, // habitats one visitor can be wowed by in a visit
  wowsAfterDrink: 1, // extra wows a drink buys

  spawnBase: 20, // seconds between visitors with zero hearts in the zoo
  spawnPerHeart: 0.4, // seconds faster per heart
  spawnMin: 2.5,
  maxDrawn: 40, // visitors beyond this are only counted
  extraStay: 45,

  babyGrow: 300, // seconds a baby stays small
  hatchHearts: 2, // an egg only warms while its habitat has this many hearts
  rareChance: 0.05, // share of babies born golden
  careFirst: 25, // seconds before a new baby first asks for care
  careEvery: 75, // seconds between a baby's requests, give or take
  careWait: 40, // seconds a request stays up before the baby gives up, with no penalty
  careStars: 2,
  careAtOnce: 2, // babies asking at the same time, across the whole zoo
  babyBonus: 1, // extra stars for a wow at a habitat with a baby
  releaseStars: 5, // at least this many for releasing a grown animal
  releaseShare: 0.01, // or this share of the animal's unlock price, if that is more
  rareTimes: 3, // a golden animal's release is worth this many times more
  newsSecs: 9, // how long the "new baby" banner stays up
  itemMax: 2, // toys per habitat

  nameMax: 14, // letters in a habitat name

  stopsMax: 2, // treats and activities one visitor enjoys per visit

  keeperAt: 3, // one poop-scooping zookeeper arrives for every this many habitats
  keeperMax: 9,
  feederAt: 5, // one bowl-filling zookeeper arrives for every this many habitats
  feederMax: 6,
  feedBelow: 25, // a feeder tops up a bowl or a trough with fewer seconds than this left
  rangerAt: 8, // one ranger arrives for every this many habitats
  rangerMax: 3,
  rangerShare: 0.5, // a ranger's release earns this share of the usual stars
  farewellSecs: 6, // how long the "went to the wild" banner stays up
  groomerAt: 4, // one animal-washing zookeeper arrives for every this many habitats
  groomerMax: 7,
  keeperSpeed: 3,
  keeperScoop: 0.8, // seconds to scoop one poop or fill one bowl

  smashHits: 3, // hits to knock down a habitat
  smashReset: 4, // seconds before a cracked habitat mends
  decorRange: 2, // tiles from a habitat's edge within which a decoration counts

  firstEvent: 150,
  eventEvery: 200, // seconds between events, plus up to eventJitter
  eventJitter: 100,
  monkeySecs: 40,
  monkeySpeed: 2.5,
  monkeyStars: 10, // at least this many for catching the monkey
  monkeyShare: 0.03, // or this share of the player's stars, if that is more
  rainSecs: 15,
  heatSecs: 30,
  heatDrain: 4, // a trough empties this many times faster in a habitat with no sprinkler
  rainRun: 1.8, // visitors hurry out this many times faster in the rain
  tripSecs: 60,
  tripRate: 0.5, // spawn interval multiplier during a school trip
};

/*
 * UNLOCK PRICES. Every `unlock` and `stars` number in this file was fitted with
 * `npx vite-node scripts/pacing.ts tune 40`, so that a young player who builds
 * everything opens something new about once a minute and reaches the last
 * unlock at about 40 minutes. Change the rules that earn stars, or add content,
 * and the prices need fitting again. Foods, toys, and biomes have no price of
 * their own: deriveUnlocks() opens each with the first animal that needs it.
 */

/** The zoo grows as lifetime stars pass each number. Bounds are inclusive tiles. */
export const PLOTS = [
  { stars: 0, ...T.start },
  { stars: 65, x0: 5, y0: 20, x1: 24, y1: 29 },
  { stars: 550, x0: 5, y0: 14, x1: 24, y1: 29 },
  { stars: 2200, x0: 0, y0: 8, x1: 29, y1: 29 },
  { stars: 10600, x0: 0, y0: 0, x1: 29, y1: 29 },
];

/** Names the dice button offers, so a habitat can be named without typing. */
export const NAMES = [
  'Stripe Town', 'Sunny Hill', 'Splash Bay', 'Snack Shack', 'Cozy Corner', 'Wild Woods', 'Roar Rock',
  'Tall Tales', 'Happy Hollow', 'Mud Club', 'Zoomies', 'Cloud Nine', 'Wiggle Park', 'Pebble Beach',
  'Banana Bend', 'The Den', 'Nap Nook', 'Tumble Yard', 'Bubble Cove', 'Star Meadow',
];

/** Names given to animals as they arrive or are born. The player can change any of them. */
export const ANIMAL_NAMES = [
  'Biscuit', 'Pebble', 'Mango', 'Noodle', 'Pickle', 'Sunny', 'Waffle', 'Bean', 'Peanut', 'Clover', 'Ziggy', 'Pumpkin',
  'Olive', 'Sprout', 'Maple', 'Dot', 'Cocoa', 'Tater', 'Juno', 'Bubbles', 'Fig', 'Pip', 'Honey', 'Moose', 'Kiwi', 'Nugget',
  'Pepper', 'Mochi', 'Acorn', 'Button', 'Comet', 'Daisy', 'Echo', 'Fern', 'Ginger', 'Hazel', 'Indy', 'Jelly', 'Koko',
  'Lemon', 'Milo', 'Nova', 'Oreo', 'Poppy', 'Quill', 'Rolo', 'Scout', 'Toffee', 'Willow', 'Yoyo', 'Zuzu', 'Basil',
];

/** The entrance gate. It counts as a path tile and cannot be built on. */
export const GATE = { x: 14, y: 29 };

// The unlock numbers of biomes, foods, and toys are filled in by deriveUnlocks() below.
export const BIOMES: Record<Biome, { color: string; unlock: number }> = {
  grass: { color: '#6fc24f', unlock: 0 },
  sand: { color: '#ecd28a', unlock: 0 },
  ice: { color: '#d9f1ff', unlock: 0 },
  water: { color: '#6ec3f0', unlock: 0 },
};

export type FoodId = 'hay' | 'leaves' | 'meat' | 'bugs' | 'fish' | 'fruit' | 'shrimp' | 'bamboo' | 'egg';
export type ItemId = 'tree' | 'rock' | 'tunnel' | 'ball' | 'slide' | 'swing' | 'pool' | 'log';
export type DecorId = 'bench' | 'flowers' | 'pine' | 'lamp' | 'flag' | 'fountain';
export type SpeciesId = 'zebra' | 'giraffe' | 'lion' | 'meerkat' | 'camel' | 'penguin' | 'polarbear' | 'otter'
  | 'monkey' | 'elephant' | 'flamingo' | 'crocodile' | 'panda'
  | 'tortoise' | 'chameleon' | 'snake' | 'komodo'
  | 'tiger' | 'hippo' | 'rhino' | 'kangaroo' | 'koala' | 'sloth' | 'gorilla' | 'parrot' | 'owl' | 'seal' | 'wolf' | 'redpanda';

export const FOODS: Record<FoodId, { icon: string; unlock: number }> = {
  hay: { icon: '🌾', unlock: 0 },
  leaves: { icon: '🌿', unlock: 0 },
  meat: { icon: '🍖', unlock: 0 },
  bugs: { icon: '🐞', unlock: 0 },
  fish: { icon: '🐟', unlock: 0 },
  fruit: { icon: '🍌', unlock: 0 },
  shrimp: { icon: '🦐', unlock: 0 },
  bamboo: { icon: 'bamboo', unlock: 0 },
  egg: { icon: '🥚', unlock: 0 },
};

export const ITEMS: Record<ItemId, { icon: string; unlock: number }> = {
  tree: { icon: '🌳', unlock: 0 },
  rock: { icon: '⛰️', unlock: 0 },
  tunnel: { icon: 'tunnel', unlock: 0 },
  ball: { icon: 'ball', unlock: 0 },
  slide: { icon: 'slide', unlock: 0 },
  swing: { icon: 'swing', unlock: 0 },
  pool: { icon: 'pool', unlock: 0 },
  log: { icon: 'log', unlock: 0 },
};

export type GearId = 'cover' | 'sprinkler';

/**
 * Weather gear, one of each per habitat. A rain cover keeps the animals from
 * getting muddy in the rain; a sprinkler keeps them cool in a heat wave. These
 * two prices are set by hand, not by the pacing fit.
 */
export const GEAR: Record<GearId, { icon: string; unlock: number }> = {
  cover: { icon: 'cover', unlock: 120 },
  sprinkler: { icon: 'sprinkler', unlock: 600 },
};

export type ShopId = 'drink' | 'icecream' | 'snack' | 'gift' | 'playground' | 'facepaint' | 'carousel' | 'bouncy';

/**
 * Stores and activities, one tile each. A drink quenches thirst. Treats and
 * fun are stops a visitor makes between habitats; each one earns a star.
 */
export const SHOPS: Record<ShopId, { icon: string; unlock: number; need: 'drink' | 'treat' | 'fun'; bubble: string; secs: number }> = {
  drink: { icon: 'stand', unlock: 0, need: 'drink', bubble: '🥤', secs: 3 },
  icecream: { icon: 'icecream', unlock: 6, need: 'treat', bubble: 'cone', secs: 3 },
  playground: { icon: 'playground', unlock: 40, need: 'fun', bubble: 'yay', secs: 5 },
  snack: { icon: 'snack', unlock: 300, need: 'treat', bubble: 'popcorn', secs: 3 },
  facepaint: { icon: 'facepaint', unlock: 1600, need: 'fun', bubble: 'yay', secs: 4 },
  gift: { icon: 'gift', unlock: 2800, need: 'treat', bubble: 'balloon', secs: 3 },
  carousel: { icon: 'carousel', unlock: 4400, need: 'fun', bubble: 'yay', secs: 6 },
  bouncy: { icon: 'bouncy', unlock: 6400, need: 'fun', bubble: 'yay', secs: 6 },
};

/** Decorations sit on one tile. One near a habitat adds a star to each of its wows. */
export const DECOR: Record<DecorId, { icon: string; unlock: number }> = {
  bench: { icon: 'bench', unlock: 0 },
  flowers: { icon: 'flowers', unlock: 0 },
  pine: { icon: 'pine', unlock: 1 },
  lamp: { icon: 'lamp', unlock: 25 },
  flag: { icon: 'flag', unlock: 900 },
  fountain: { icon: 'fountain', unlock: 5300 },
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
  /** Whether the young arrive as eggs in a nest or are born live. */
  young: 'egg' | 'live';
  /** Fewest and most young at a time. */
  litter: [number, number];
  /** Seconds two adults must both hold three hearts before young arrive. */
  wait: number;
  /** Seconds an egg takes to hatch in a happy habitat. Zero for live young. */
  hatch: number;
  /** What a baby of this species is called. */
  baby: string;
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  zebra: { name: 'Zebra', icon: '🦓', biome: 'grass', food: 'hay', friend: 'buddy', unlock: 0, young: 'live', litter: [1, 1], wait: 150, hatch: 0, baby: 'foal' },
  giraffe: { name: 'Giraffe', icon: '🦒', biome: 'grass', food: 'leaves', friend: 'tree', unlock: 0, young: 'live', litter: [1, 1], wait: 180, hatch: 0, baby: 'calf' },
  lion: { name: 'Lion', icon: '🦁', biome: 'grass', food: 'meat', friend: 'rock', unlock: 2, young: 'live', litter: [1, 3], wait: 180, hatch: 0, baby: 'cub' },
  meerkat: { name: 'Meerkat', icon: 'meerkat', biome: 'sand', food: 'bugs', friend: 'tunnel', unlock: 90, young: 'live', litter: [2, 3], wait: 100, hatch: 0, baby: 'pup' },
  camel: { name: 'Camel', icon: '🐫', biome: 'sand', food: 'hay', friend: 'buddy', unlock: 700, young: 'live', litter: [1, 1], wait: 200, hatch: 0, baby: 'calf' },
  penguin: { name: 'Penguin', icon: '🐧', biome: 'ice', food: 'fish', friend: 'buddy', unlock: 3800, young: 'egg', litter: [1, 1], wait: 150, hatch: 90, baby: 'chick' },
  polarbear: { name: 'Polar bear', icon: '🐻‍❄️', biome: 'ice', food: 'fish', friend: 'ball', unlock: 6000, young: 'live', litter: [1, 2], wait: 240, hatch: 0, baby: 'cub' },
  otter: { name: 'Otter', icon: '🦦', biome: 'water', food: 'fish', friend: 'slide', unlock: 7700, young: 'live', litter: [2, 2], wait: 140, hatch: 0, baby: 'pup' },
  monkey: { name: 'Monkey', icon: '🐒', biome: 'grass', food: 'fruit', friend: 'swing', unlock: 130, young: 'live', litter: [1, 1], wait: 150, hatch: 0, baby: 'infant' },
  elephant: { name: 'Elephant', icon: '🐘', biome: 'grass', food: 'hay', friend: 'pool', unlock: 2500, young: 'live', litter: [1, 1], wait: 300, hatch: 0, baby: 'calf' },
  flamingo: { name: 'Flamingo', icon: '🦩', biome: 'water', food: 'shrimp', friend: 'buddy', unlock: 9600, young: 'egg', litter: [1, 1], wait: 150, hatch: 75, baby: 'chick' },
  crocodile: { name: 'Crocodile', icon: '🐊', biome: 'water', food: 'meat', friend: 'rock', unlock: 11700, young: 'egg', litter: [2, 3], wait: 180, hatch: 90, baby: 'hatchling' },
  panda: { name: 'Panda', icon: '🐼', biome: 'grass', food: 'bamboo', friend: 'ball', unlock: 13100, young: 'live', litter: [1, 1], wait: 300, hatch: 0, baby: 'cub' },
  // Reptiles. The crocodile above is one too.
  tortoise: { name: 'Tortoise', icon: '🐢', biome: 'sand', food: 'leaves', friend: 'buddy', unlock: 210, young: 'egg', litter: [2, 2], wait: 150, hatch: 90, baby: 'hatchling' },
  chameleon: { name: 'Chameleon', icon: '🦎', biome: 'grass', food: 'bugs', friend: 'tree', unlock: 1400, young: 'egg', litter: [2, 3], wait: 120, hatch: 60, baby: 'hatchling' },
  snake: { name: 'Snake', icon: '🐍', biome: 'sand', food: 'egg', friend: 'log', unlock: 5000, young: 'egg', litter: [2, 3], wait: 120, hatch: 75, baby: 'hatchling' },
  komodo: { name: 'Komodo dragon', icon: 'komodo', biome: 'sand', food: 'meat', friend: 'pool', unlock: 11200, young: 'egg', litter: [2, 2], wait: 200, hatch: 100, baby: 'hatchling' },
  // Twelve more, added together.
  koala: { name: 'Koala', icon: 'koala', biome: 'grass', food: 'leaves', friend: 'tree', unlock: 160, young: 'live', litter: [1, 1], wait: 180, hatch: 0, baby: 'joey' },
  kangaroo: { name: 'Kangaroo', icon: 'kangaroo', biome: 'sand', food: 'hay', friend: 'buddy', unlock: 450, young: 'live', litter: [1, 1], wait: 150, hatch: 0, baby: 'joey' },
  parrot: { name: 'Parrot', icon: 'parrot', biome: 'grass', food: 'fruit', friend: 'swing', unlock: 1200, young: 'egg', litter: [2, 3], wait: 130, hatch: 70, baby: 'chick' },
  owl: { name: 'Owl', icon: 'owl', biome: 'grass', food: 'meat', friend: 'tree', unlock: 1900, young: 'egg', litter: [2, 3], wait: 130, hatch: 75, baby: 'owlet' },
  hippo: { name: 'Hippo', icon: 'hippo', biome: 'water', food: 'hay', friend: 'buddy', unlock: 3100, young: 'live', litter: [1, 1], wait: 260, hatch: 0, baby: 'calf' },
  rhino: { name: 'Rhino', icon: 'rhino', biome: 'grass', food: 'hay', friend: 'rock', unlock: 3400, young: 'live', litter: [1, 1], wait: 300, hatch: 0, baby: 'calf' },
  seal: { name: 'Seal', icon: 'seal', biome: 'water', food: 'fish', friend: 'ball', unlock: 4600, young: 'live', litter: [1, 1], wait: 180, hatch: 0, baby: 'pup' },
  sloth: { name: 'Sloth', icon: 'sloth', biome: 'grass', food: 'leaves', friend: 'swing', unlock: 5700, young: 'live', litter: [1, 1], wait: 240, hatch: 0, baby: 'baby' },
  wolf: { name: 'Arctic wolf', icon: 'wolf', biome: 'ice', food: 'meat', friend: 'buddy', unlock: 7200, young: 'live', litter: [2, 4], wait: 160, hatch: 0, baby: 'pup' },
  tiger: { name: 'Tiger', icon: 'tiger', biome: 'grass', food: 'meat', friend: 'pool', unlock: 8900, young: 'live', litter: [2, 3], wait: 200, hatch: 0, baby: 'cub' },
  gorilla: { name: 'Gorilla', icon: 'gorilla', biome: 'grass', food: 'leaves', friend: 'log', unlock: 10900, young: 'live', litter: [1, 1], wait: 300, hatch: 0, baby: 'infant' },
  redpanda: { name: 'Red panda', icon: 'redpanda', biome: 'grass', food: 'bamboo', friend: 'tree', unlock: 12400, young: 'live', litter: [1, 2], wait: 180, hatch: 0, baby: 'cub' },
};

export type Goal =
  | { id: string; kind: 'hearts'; species: SpeciesId; n: number; stars: number }
  | { id: string; kind: 'wows'; n: number; stars: number }
  | { id: string; kind: 'stand'; n: number; stars: number }
  | { id: string; kind: 'decor'; n: number; stars: number }
  | { id: string; kind: 'babies'; n: number; stars: number }
  | { id: string; kind: 'release'; n: number; stars: number };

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
  { id: 'baby1', kind: 'babies', n: 1, stars: 5 },
  { id: 'release1', kind: 'release', n: 1, stars: 5 },
  { id: 'baby5', kind: 'babies', n: 5, stars: 10 },
  { id: 'release5', kind: 'release', n: 5, stars: 10 },
];

/**
 * Fills in the unlock numbers that follow from the species list, so the game
 * never offers an animal whose habitat, food, or toy is still locked:
 * a food, toy, or biome unlocks with the first animal that needs it.
 * Goal cards for an animal pay a share of that animal's unlock price.
 * Call again after changing any species unlock.
 */
export function deriveUnlocks(): void {
  const first = <K extends string>(rec: Record<K, { unlock: number }>, uses: (sp: SpeciesDef) => K | null): void => {
    for (const k of Object.keys(rec) as K[]) {
      const users = Object.values(SPECIES).filter(sp => uses(sp) === k);
      rec[k].unlock = users.length ? Math.min(...users.map(sp => sp.unlock)) : 0;
    }
  };
  first(FOODS, sp => sp.food);
  first(ITEMS, sp => (sp.friend === 'buddy' ? null : sp.friend));
  first(BIOMES, sp => sp.biome);
  for (const g of GOALS) {
    if (g.kind === 'hearts') g.stars = Math.max(2, Math.round(SPECIES[g.species].unlock * 0.08));
    else if (g.kind === 'wows') g.stars = g.n;
    else if (g.kind === 'babies' || g.kind === 'release') g.stars = 5 * g.n;
    else g.stars = 5 * Math.ceil(g.n / 3);
  }
}
deriveUnlocks();
