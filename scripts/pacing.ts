// Pacing simulation: scripted players build a zoo, and we record when each
// thing unlocks. It measures how long the content lasts, not whether it is fun.
//
//   npx vite-node scripts/pacing.ts          report for three kinds of player
//   npx vite-node scripts/pacing.ts tune 30  fit the unlock prices so the
//                                            young player's last unlock lands
//                                            at 30 minutes, then report

import { T, SPECIES, SHOPS, DECOR, PLOTS, GOALS, GEAR, deriveUnlocks } from '../src/data';
import type { SpeciesId, ShopId, DecorId, GearId } from '../src/data';
import * as sim from '../src/sim';

interface Bot {
  name: string;
  secsPerAction: number; // how fast the player taps out decisions
  refillBelow: number; // refills a bowl when it has this many seconds left
  catchMonkey: number; // chance of catching each monkey
  extras: boolean; // builds stores and decorations
  quiz: number; // chance of answering a "Meet the animal" card right
}

const YOUNG: Bot = { name: 'Young player (an action every 10 s)', secsPerAction: 10, refillBelow: 0, catchMonkey: 0.4, extras: true, quiz: 0.6 };
const BOTS: Bot[] = [
  YOUNG,
  { name: 'Keen player (an action every 4 s)', secsPerAction: 4, refillBelow: 20, catchMonkey: 0.8, extras: true, quiz: 0.9 },
  { name: 'Animals only (an action every 10 s, no stores or decorations)', secsPerAction: 10, refillBelow: 0, catchMonkey: 0.4, extras: false, quiz: 0.6 },
];

// Every price the player works toward, in the order it should open.
const LADDER: [string, { unlock: number } | { stars: number }][] = [
  ['pine tree', DECOR.pine], ['lion', SPECIES.lion], ['ice cream', SHOPS.icecream], ['lamp', DECOR.lamp],
  ['playground', SHOPS.playground], ['land 2', PLOTS[1]], ['meerkat', SPECIES.meerkat], ['monkey', SPECIES.monkey],
  ['koala', SPECIES.koala], ['tortoise', SPECIES.tortoise], ['popcorn', SHOPS.snack], ['kangaroo', SPECIES.kangaroo],
  ['land 3', PLOTS[2]], ['camel', SPECIES.camel], ['flag', DECOR.flag], ['parrot', SPECIES.parrot],
  ['chameleon', SPECIES.chameleon], ['face painting', SHOPS.facepaint], ['owl', SPECIES.owl], ['land 4', PLOTS[3]],
  ['elephant', SPECIES.elephant], ['gift shop', SHOPS.gift], ['hippo', SPECIES.hippo], ['rhino', SPECIES.rhino],
  ['penguin', SPECIES.penguin], ['carousel', SHOPS.carousel], ['seal', SPECIES.seal], ['snake', SPECIES.snake],
  ['fountain', DECOR.fountain], ['sloth', SPECIES.sloth], ['polar bear', SPECIES.polarbear], ['bouncy castle', SHOPS.bouncy],
  ['Arctic wolf', SPECIES.wolf], ['otter', SPECIES.otter], ['tiger', SPECIES.tiger], ['flamingo', SPECIES.flamingo],
  ['land 5', PLOTS[4]], ['gorilla', SPECIES.gorilla], ['Komodo dragon', SPECIES.komodo], ['crocodile', SPECIES.crocodile],
  ['red panda', SPECIES.redpanda], ['panda', SPECIES.panda],
];
const price = (o: { unlock: number } | { stars: number }) => ('unlock' in o ? o.unlock : o.stars);
const setPrice = (o: { unlock: number } | { stars: number }, n: number) => { if ('unlock' in o) o.unlock = n; else o.stars = n; };

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const pts = (xs: number[], y: number): [number, number][] => xs.map(x => [x, y]);
const col = (x: number, ys: number[]): [number, number][] => ys.map(y => [x, y]);
// Roads and habitat spots the player uses as each piece of land opens.
const ROADS: [number, number][][] = [
  [...pts(range(9, 20), 25), ...col(14, range(26, 28))],
  pts([...range(5, 8), ...range(21, 24)], 25),
  [...col(14, range(19, 24)), ...pts(range(5, 24), 19)],
  [...col(14, range(13, 18)), ...pts(range(0, 29), 13), ...pts([...range(0, 4), ...range(25, 29)], 25), ...pts([...range(0, 4), ...range(25, 29)], 19)],
  [...col(14, range(8, 12)), ...pts(range(0, 29), 7)],
];
const SLOTS: [number, number, number][] = [ // x, y, land index
  [9, 21, 0], [15, 21, 0], [9, 26, 0], [16, 26, 0],
  [5, 21, 1], [20, 21, 1], [5, 26, 1], [20, 26, 1],
  [5, 15, 2], [9, 15, 2], [15, 15, 2], [20, 15, 2],
  [5, 9, 3], [9, 9, 3], [15, 9, 3], [20, 9, 3], [0, 21, 3],
  [25, 21, 3], [0, 15, 3], [25, 15, 3], [0, 9, 3], [25, 9, 3], [0, 26, 3], [25, 26, 3],
  [0, 3, 4], [5, 3, 4], [9, 3, 4], [15, 3, 4], [20, 3, 4], [25, 3, 4],
];
const SHOP_SPOTS: [number, number, number][] = [[13, 26, 0], [15, 26, 0], [13, 27, 0], [15, 27, 0], [13, 28, 0], [15, 28, 0], [13, 23, 2], [13, 22, 2]];
const reserved = new Set<string>();
for (const r of ROADS) for (const [x, y] of r) reserved.add(x + ',' + y);
for (const [sx, sy] of SLOTS) for (const dx of range(0, 3)) for (const dy of range(0, 3)) reserved.add(sx + dx + ',' + (sy + dy));
for (const [x, y] of SHOP_SPOTS) reserved.add(x + ',' + y);

export function run(bot: Bot, minutes: number) {
  const order = (Object.keys(SPECIES) as SpeciesId[]).sort((a, b) => SPECIES[a].unlock - SPECIES[b].unlock);
  const shopOrder = (Object.keys(SHOPS) as ShopId[]).sort((a, b) => SHOPS[a].unlock - SHOPS[b].unlock);
  const s = sim.newState(12345);
  let budget = 2, seedRoll = 1;
  const roll = () => ((seedRoll = (seedRoll * 16807) % 2147483647) / 2147483647);
  const built = new Set<SpeciesId>(), shopsBuilt = new Set<ShopId>(), decorated = new Set<number>();
  let roadsDone = 0, monkeySeen = false, idle = 0, idle30 = 0;
  const firstAt: Record<string, number> = {};
  const mark = (k: string) => { if (!(k in firstAt)) firstAt[k] = s.time; };
  const starsAt: number[] = []; // one entry per second

  for (let tick = 0; tick < minutes * 60 / T.step; tick++) {
    sim.step(s);
    budget = Math.min(4, budget + T.step / bot.secsPerAction);
    if (tick % Math.round(1 / T.step) === 0) starsAt.push(s.stars);
    if (s.journal.length === order.length) mark('every sticker');
    if (s.goal >= GOALS.length) mark('all goal cards');
    if (s.staff.some(k => k.role === 'scoop')) mark('first scooper');
    if (s.staff.some(k => k.role === 'feed')) mark('first feeder');
    if (s.staff.some(k => k.role === 'wash')) mark('first groomer');
    if (sim.hasRanger(s)) mark('first ranger');

    if (s.event?.kind === 'monkey') {
      if (!monkeySeen) { monkeySeen = true; if (roll() < bot.catchMonkey) sim.catchMonkey(s, s.event.x, s.event.y); }
    } else monkeySeen = false;

    let acted = false;
    while (budget >= 1) {
      const act = (cost = 1) => { budget -= cost; acted = true; };
      const ill = s.habitats.find(h => h.animals.some(a => a.status !== 'ok') && !s.vets.some(v => v.habId === h.id));
      if (ill) { sim.callVet(s, ill.id); act(); continue; }
      const hungry = s.habitats.find(h => h.animals.length && h.food && h.bowl <= bot.refillBelow);
      if (hungry) { sim.refill(s, hungry.id); act(); continue; }
      const thirsty = s.habitats.find(h => h.animals.length && h.water <= bot.refillBelow);
      if (thirsty) { sim.water(s, thirsty.id); act(); continue; }
      // A crowded habitat: send the longest resident to the wild.
      const packed = s.habitats.find(h => sim.troubles(h).crowded && h.animals.some(a => sim.canRelease(s, a)));
      if (packed) {
        const who = sim.releasable(s, packed) ?? packed.animals.find(a => sim.canRelease(s, a))!;
        sim.release(s, packed.id, who.id);
        act();
        continue;
      }
      const messy = s.habitats.find(h => h.poops.length >= 3);
      if (messy) { const p = messy.poops[0]; sim.scoop(s, messy.id, p.x, p.y); act(); continue; }
      if (roadsDone < ROADS.length && s.stars >= PLOTS[roadsDone].stars) {
        for (const [x, y] of ROADS[roadsDone]) sim.setPath(s, x, y);
        act(Math.ceil(ROADS[roadsDone].length / 4));
        roadsDone++;
        continue;
      }
      const next = order.find(id => !built.has(id) && s.stars >= SPECIES[id].unlock);
      const slot = SLOTS[built.size];
      if (next && slot && s.stars >= PLOTS[slot[2]].stars && roadsDone > slot[2]) {
        const sp = SPECIES[next];
        const hid = sim.placeHabitat(s, slot[0], slot[1], sp.biome);
        if (hid) {
          sim.meet(s, next, roll() < bot.quiz); // the "Meet the animal" card
          sim.addAnimal(s, hid, next);
          sim.addAnimal(s, hid, next);
          sim.setFood(s, hid, sp.food);
          if (sp.friend !== 'buddy') sim.addItem(s, hid, sp.friend);
          built.add(next);
          act(5);
          continue;
        }
      }
      if (bot.extras) {
        const shop = shopOrder.find(k => !shopsBuilt.has(k) && s.stars >= SHOPS[k].unlock);
        const spot = SHOP_SPOTS[shopsBuilt.size];
        if (shop && spot && roadsDone > spot[2] && sim.placeStand(s, spot[0], spot[1], shop)) { shopsBuilt.add(shop); act(); continue; }
        const bare = s.habitats.find(h => !decorated.has(h.id));
        if (bare) {
          decorated.add(bare.id);
          const kinds = (Object.keys(DECOR) as DecorId[]).filter(k => s.stars >= DECOR[k].unlock);
          let done = false;
          for (let dx = -2; dx <= 5 && !done; dx++) for (let dy = -2; dy <= 5 && !done; dy++) {
            if (!reserved.has(bare.x + dx + ',' + (bare.y + dy))) done = sim.placeDecor(s, bare.x + dx, bare.y + dy, kinds[kinds.length - 1]);
          }
          act();
          continue;
        }
      }
      const gear = (Object.keys(GEAR) as GearId[]).find(k => s.stars >= GEAR[k].unlock && s.habitats.some(h => !h.gear.includes(k)));
      if (gear) { sim.addGear(s, s.habitats.find(h => !h.gear.includes(gear))!.id, gear); act(); continue; }
      const unwatched = sim.hasRanger(s) && s.habitats.find(h => !h.ranger);
      if (unwatched) { sim.setRanger(s, unwatched.id, true); act(); continue; }
      const dirty = s.habitats.find(h => h.animals.some(a => a.muddy));
      if (dirty) { sim.scrub(s, dirty.id, dirty.animals.find(a => a.muddy)!.id, 1); act(); continue; }
      const asking = s.habitats.find(h => h.animals.some(a => (a.want ?? 0) > 0));
      if (asking) { sim.careFor(s, asking.id); act(); continue; }
      const ready = s.habitats.find(h => sim.releasable(s, h));
      if (ready) { sim.release(s, ready.id); act(); continue; }
      break; // nothing left to do right now
    }
    if (!acted && budget >= 1) {
      idle += T.step;
      if (s.time <= 1800) idle30 += T.step;
    }
  }
  return { s, firstAt, starsAt, idle, idle30, built: built.size, shops: shopsBuilt.size };
}

const clock = (secs: number | undefined) => (secs == null || secs < 0 ? '—' : `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`);
const reachedAt = (starsAt: number[], n: number) => starsAt.findIndex(v => v >= n);

/** Rounds a price to a number a child can read at a glance. */
function nice(n: number): number {
  const stepFor = n < 20 ? 1 : n < 100 ? 5 : n < 300 ? 10 : n < 1000 ? 50 : 100;
  return Math.max(1, Math.round(n / stepFor) * stepFor);
}

function tune(minutes: number): void {
  const targets = LADDER.map((_, i) => minutes * 60 * Math.pow((i + 1) / LADDER.length, 1.3));
  for (let round = 0; round < 14; round++) {
    const { starsAt } = run(YOUNG, minutes + 20);
    let prev = 0, drift = 0;
    LADDER.forEach(([, o], i) => {
      // Set each price to what the player has earned by its target time, easing
      // toward it so the fit settles (a cheaper unlock also raises income).
      const want = Math.max(prev + 1, starsAt[Math.round(targets[i])]);
      const eased = Math.max(prev + 1, Math.round(Math.exp((Math.log(price(o) + 1) + Math.log(want + 1)) / 2) - 1));
      drift += Math.abs(eased - price(o)) / (price(o) + 1);
      setPrice(o, eased);
      prev = eased;
    });
    deriveUnlocks();
    if (drift / LADDER.length < 0.01) break;
  }
  let prev = 0;
  for (const [, o] of LADDER) {
    const n = Math.max(nice(price(o)), prev + (prev < 20 ? 1 : 5));
    setPrice(o, n);
    prev = n;
  }
  deriveUnlocks();
  console.log('tuned prices: ' + LADDER.map(([name, o]) => `${name} ${price(o)}`).join(', '));
}

const [mode, arg] = process.argv.slice(2);
if (mode === 'tune') tune(Number(arg) || 30);

for (const bot of BOTS) {
  const { s, firstAt, starsAt, idle30, built, shops } = run(bot, 60);
  const at = LADDER.map(([, o]) => reachedAt(starsAt, price(o)));
  const gaps = at.map((t, i) => (t < 0 ? NaN : t - (i ? at[i - 1] : 0))).filter(g => !Number.isNaN(g));
  console.log('\n== ' + bot.name);
  console.log('stars at minute 5 / 10 / 20 / 30 / 45 / 60:', [5, 10, 20, 30, 45, 60].map(m => starsAt[m * 60 - 1]).join(' / '));
  console.log('unlocks by minute 5 / 10 / 20 / 30:', [5, 10, 20, 30].map(m => at.filter(t => t >= 0 && t < m * 60).length).join(' / '), `of ${LADDER.length}`);
  console.log('first unlock', clock(at[0]), '| lion', clock(at[1]), '| last unlock (panda)', clock(at[at.length - 1]),
    '| longest wait between unlocks', clock(Math.max(...gaps)));
  console.log('first scooper', clock(firstAt['first scooper']), '| first feeder', clock(firstAt['first feeder']), '| first ranger', clock(firstAt['first ranger']),
    '| every sticker', clock(firstAt['every sticker']), '| all goal cards', clock(firstAt['all goal cards']));
  console.log(`built ${built} habitats and ${shops} stores | nothing to build or tend for ${clock(idle30)} of the first 30 minutes | stars after an hour ${s.stars}`);
  if (bot === YOUNG) console.log('when each unlock arrives: ' + LADDER.map(([name], i) => `${name} ${clock(at[i])}`).join(', '));
}
