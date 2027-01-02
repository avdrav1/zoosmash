import { describe, it, expect } from 'vitest';
import { T, GATE, GOALS } from '../src/data';
import {
  newState, step, placeHabitat, moveHabitat, setPath, placeStand, addAnimal, setFood, refill,
  addItem, scoop, callVet, smashAt, placeDecor, boosted, renameHabitat, hearts, baseHearts, exportSave, importSave, reachableHabitats,
  goalProgress, skipGoal, canPlaceHabitat, bounds, isBaby, catchMonkey, nextUnlock,
  careFor, release, releasable, renameAnimal,
  water, scrub, addGear, troubles, wildReady, releasePrize, unmet, meet, quizPrize, hasRanger, setRanger, rangerPick,
} from '../src/sim';
import { FACTS } from '../src/facts';
import { quizFor, withArticle, FOOD_WORD, HOME_WORD } from '../src/quiz';
import { SPECIES, SHOPS, BIOMES, PLOTS, FOODS, ITEMS, GEAR } from '../src/data';
import type { SpeciesId } from '../src/data';
import type { State } from '../src/sim';

/** The running event's kind. Read through a function so TypeScript does not assume it from an earlier line. */
const kindNow = (s: State): string | undefined => s.event?.kind;

const run = (s: State, secs: number) => {
  for (let i = 0; i < Math.round(secs / T.step); i++) step(s);
};

/** A zebra habitat above the gate with a path from the gate to its edge. */
function zebraZoo(pathToo = true) {
  const s = newState(7);
  const id = placeHabitat(s, 13, 22, 'grass');
  addAnimal(s, id, 'zebra');
  addAnimal(s, id, 'zebra');
  setFood(s, id, 'hay');
  if (pathToo) for (let y = 26; y < GATE.y; y++) setPath(s, GATE.x, y);
  return { s, id, h: s.habitats[0] };
}

describe('building', () => {
  it('places habitats only on free tiles inside the unlocked area', () => {
    const s = newState();
    expect(placeHabitat(s, 13, 22, 'grass')).toBeGreaterThan(0);
    expect(placeHabitat(s, 15, 24, 'grass')).toBe(0); // overlaps
    expect(placeHabitat(s, 0, 0, 'grass')).toBe(0); // locked ground
    expect(canPlaceHabitat(s, 12, 26)).toBe(false); // covers the gate
    expect(setPath(s, 14, 23)).toBe(false); // inside a habitat
    expect(setPath(s, GATE.x, 28)).toBe(true);
  });

  it('moves a habitat and removes things', () => {
    const { s, id } = zebraZoo();
    expect(moveHabitat(s, id, 9, 20)).toBe(true);
    expect(s.habitats[0].x).toBe(9);
    expect(smashAt(s, GATE.x, 27)).toBe('path');
    expect(smashAt(s, 0, 0)).toBeNull();
  });

  it('keeps one species per habitat and caps how many it holds', () => {
    const { s, id } = zebraZoo();
    expect(addAnimal(s, id, 'giraffe')).toBe(false);
    for (let i = 2; i < T.habMax; i++) expect(addAnimal(s, id, 'zebra')).toBe(true);
    expect(addAnimal(s, id, 'zebra')).toBe(false);
  });
});

describe('hearts', () => {
  it('gives one heart per met need', () => {
    const s = newState();
    const id = placeHabitat(s, 13, 22, 'grass');
    addAnimal(s, id, 'zebra');
    const h = s.habitats[0];
    expect(hearts(h, h.animals[0])).toBe(1); // biome only
    setFood(s, id, 'leaves');
    expect(hearts(h, h.animals[0])).toBe(1); // wrong food
    setFood(s, id, 'hay');
    expect(hearts(h, h.animals[0])).toBe(2);
    addAnimal(s, id, 'zebra');
    expect(hearts(h, h.animals[0])).toBe(3);
  });

  it('uses an item as the friend for a giraffe', () => {
    const s = newState();
    const id = placeHabitat(s, 13, 22, 'grass');
    addAnimal(s, id, 'giraffe');
    setFood(s, id, 'leaves');
    expect(baseHearts(s.habitats[0])).toBe(2);
    addItem(s, id, 'tree');
    expect(baseHearts(s.habitats[0])).toBe(3);
  });

  it('loses a heart when the bowl empties and regains it on refill', () => {
    const { s, id, h } = zebraZoo(false);
    run(s, T.bowlSecs - 1);
    h.poops = [];
    expect(hearts(h, h.animals[0])).toBe(3);
    run(s, 2);
    h.poops = [];
    expect(hearts(h, h.animals[0])).toBe(2);
    refill(s, id);
    expect(hearts(h, h.animals[0])).toBe(3);
  });

  it('adds poop over time, and three poops cost a heart until scooped', () => {
    const { s, id, h } = zebraZoo(false);
    s.eventT = 9999;
    run(s, T.poopEvery * 3 + 1);
    refill(s, id);
    expect(h.poops.length).toBe(3);
    expect(hearts(h, h.animals[0])).toBe(2);
    const p = h.poops[0];
    expect(scoop(s, id, p.x, p.y)).toBe(true);
    expect(hearts(h, h.animals[0])).toBe(3);
  });
});

describe('sickness and the Vet', () => {
  function neglected() {
    const s = newState();
    s.stars = 9; // enough for a lion habitat test, not enough to grow the map
    const id = placeHabitat(s, 13, 22, 'grass');
    s.habitats[0].biome = 'sand'; // wrong biome, no food, no friend
    addAnimal(s, id, 'zebra');
    return { s, id, a: s.habitats[0].animals[0], h: s.habitats[0] };
  }

  it('makes a neglected animal sick, then dead', () => {
    const { s, a } = neglected();
    run(s, T.sickAfter - 1);
    expect(a.status).toBe('ok');
    run(s, 2);
    expect(a.status).toBe('sick');
    run(s, T.dieAfter + 1);
    expect(a.status).toBe('dead');
  });

  it('heals a sick animal, which returns with one heart', () => {
    const { s, id, a, h } = neglected();
    run(s, T.sickAfter + 1);
    expect(callVet(s, id)).toBe(true);
    expect(callVet(s, id)).toBe(false); // one Vet per habitat
    run(s, T.healSecs + 10);
    expect(a.status).toBe('ok');
    expect(hearts(h, a)).toBe(1);
    expect(s.vets.length).toBe(0);
  });

  it('revives a dead animal', () => {
    const { s, id, a, h } = neglected();
    run(s, T.sickAfter + T.dieAfter + 2);
    expect(a.status).toBe('dead');
    callVet(s, id);
    run(s, 10);
    expect(a.status).toBe('dead'); // revival takes longer than healing
    run(s, T.reviveSecs);
    expect(a.status).toBe('ok');
    expect(hearts(h, a)).toBe(1);
  });

  it('does not send the Vet to a healthy habitat', () => {
    const { s, id } = zebraZoo();
    expect(callVet(s, id)).toBe(false);
  });
});

describe('visitors and stars', () => {
  it('finds habitats only when a path touches them', () => {
    const { s } = zebraZoo(false);
    expect(reachableHabitats(s).length).toBe(0);
    for (let y = 26; y < GATE.y; y++) setPath(s, GATE.x, y);
    expect(reachableHabitats(s).length).toBe(1);
  });

  it('shows lost visitors when no path leads to a habitat', () => {
    const { s } = zebraZoo(false);
    run(s, 6);
    expect(s.visitors[0].mode).toBe('lost');
    expect(s.visitors[0].bubble).toBe('❓');
    run(s, T.lostSecs + 1);
    expect(s.visitors.length).toBe(0);
    expect(s.wows).toBe(0);
  });

  it('earns a star when a visitor reaches a happy habitat', () => {
    const { s } = zebraZoo();
    run(s, 12);
    expect(s.wows).toBeGreaterThan(0);
    expect(s.stars).toBeGreaterThan(0);
  });

  it('earns no wow from animals with fewer than two hearts', () => {
    const s = newState();
    const id = placeHabitat(s, 13, 22, 'grass');
    addAnimal(s, id, 'zebra'); // one heart
    for (let y = 26; y < GATE.y; y++) setPath(s, GATE.x, y);
    run(s, 30);
    expect(s.wows).toBe(0);
  });

  it('sends thirsty visitors to a stand, or home when there is none', () => {
    const a = zebraZoo();
    run(a.s, T.thirstyAt + 8);
    expect(a.s.visitors.every(v => !v.drank)).toBe(true);

    const b = zebraZoo();
    placeStand(b.s, GATE.x + 1, 27);
    run(b.s, T.thirstyAt + 12);
    expect(b.s.visitors.some(v => v.drank)).toBe(true);
  });

  it('never keeps more than the drawn cap of visitors', () => {
    const { s, id } = zebraZoo();
    for (let i = 0; i < 3000; i++) {
      if (i % 500 === 0) refill(s, id);
      s.spawnT = 0; // force a visitor every step
      step(s);
    }
    expect(s.visitors.length).toBeLessThanOrEqual(T.maxDrawn);
  });
});

describe('unlocks and goals', () => {
  it('locks the lion, its food, and its toy until the lion unlocks', () => {
    const s = newState();
    const id = placeHabitat(s, 13, 22, 'grass');
    expect(addAnimal(s, id, 'lion')).toBe(false);
    expect(setFood(s, id, 'meat')).toBe(false);
    s.stars = SPECIES.lion.unlock;
    expect(addAnimal(s, id, 'lion')).toBe(true);
    expect(setFood(s, id, 'meat')).toBe(true);
    expect(addItem(s, id, 'rock')).toBe(true);
    expect(baseHearts(s.habitats[0])).toBe(3);
  });

  it('awards stars and draws the next card when a goal is met', () => {
    const { s } = zebraZoo(false);
    expect(goalProgress(s)).toEqual([3, 3]);
    step(s);
    expect(s.goal).toBe(1);
    expect(s.stars).toBe(GOALS[0].stars);
  });

  it('lets the player skip a card for no reward', () => {
    const s = newState();
    skipGoal(s);
    expect(s.goal).toBe(1);
    expect(s.stars).toBe(0);
  });

  it('reaches an unlocked lion from an empty zoo through play', () => {
    const { s, id } = zebraZoo();
    for (let i = 0; i < 120 && s.stars < SPECIES.lion.unlock; i++) {
      run(s, 10);
      refill(s, id);
      s.habitats[0].poops = [];
    }
    expect(s.stars).toBeGreaterThanOrEqual(SPECIES.lion.unlock);
    const lions = placeHabitat(s, 9, 20, 'grass');
    expect(addAnimal(s, lions, 'lion')).toBe(true);
  });
});

describe('saving', () => {
  it('round-trips a zoo through a save string', () => {
    const { s } = zebraZoo();
    run(s, 30);
    s.events = []; // the sound queue is not kept across a load
    const copy = importSave(exportSave(s))!;
    expect(copy).toEqual(s);
    step(s);
    step(copy);
    expect(copy).toEqual(s); // the same seed gives the same next step
  });

  it('rejects broken saves instead of crashing', () => {
    expect(importSave('not json')).toBeNull();
    expect(importSave('{"version":1}')).toBeNull();
  });
});

describe('new species, biomes, and plots', () => {
  it('lets every species reach three hearts', () => {
    for (const id of Object.keys(SPECIES) as SpeciesId[]) {
      const sp = SPECIES[id];
      const s = newState();
      s.stars = sp.unlock;
      const b = bounds(s);
      const h = placeHabitat(s, b.x0, b.y0, sp.biome);
      expect(h, id).toBeGreaterThan(0);
      expect(addAnimal(s, h, id), id).toBe(true);
      expect(setFood(s, h, sp.food), id).toBe(true);
      if (sp.friend === 'buddy') addAnimal(s, h, id);
      else expect(addItem(s, h, sp.friend), id).toBe(true);
      expect(baseHearts(s.habitats[0]), id).toBe(3);
    }
  });

  it('locks biomes and grows the map with stars', () => {
    const s = newState();
    expect(placeHabitat(s, 9, 20, 'sand')).toBe(0);
    expect(placeHabitat(s, 5, 20, 'grass')).toBe(0); // outside the first plot
    s.stars = Math.max(PLOTS[1].stars, BIOMES.sand.unlock);
    expect(placeHabitat(s, 9, 20, 'sand')).toBeGreaterThan(0);
    expect(placeHabitat(s, 5, 20, 'grass')).toBeGreaterThan(0);
    expect(bounds(s).x0).toBe(5);
  });

  it('keeps at most two toys, dropping the oldest', () => {
    const s = newState();
    s.stars = 1e6;
    const h = placeHabitat(s, 13, 22, 'grass');
    addItem(s, h, 'tree');
    addItem(s, h, 'rock');
    addItem(s, h, 'ball');
    expect(s.habitats[0].items).toEqual(['rock', 'ball']);
  });
});

describe('the journal', () => {
  it('adds a sticker the first time a species reaches three hearts', () => {
    const { s } = zebraZoo(false);
    step(s);
    expect(s.journal).toEqual(['zebra']);
    run(s, 5);
    expect(s.journal.length).toBe(1);
  });
});

describe('families', () => {
  /** A habitat of two happy adults with the bowl kept full and the poop cleared. */
  function pair(species: SpeciesId, seed = 11) {
    const sp = SPECIES[species];
    const s = newState(seed);
    s.stars = 1e6;
    s.seenStars = 1e6;
    s.goal = 99;
    s.eventT = 9999;
    const id = placeHabitat(s, 13, 22, sp.biome);
    addAnimal(s, id, species);
    addAnimal(s, id, species);
    setFood(s, id, sp.food);
    if (sp.friend !== 'buddy') addItem(s, id, sp.friend);
    const h = s.habitats[0];
    const tend = (secs: number) => {
      for (let i = 0; i < Math.round(secs / T.step); i++) {
        if (i % 50 === 0) { h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; for (const a of h.animals) a.muddy = false; }
        step(s);
      }
    };
    return { s, id, h, sp, tend };
  }

  it('brings live young after the species\' own wait, named and small', () => {
    const { s, h, sp, tend } = pair('zebra');
    tend(sp.wait - 2);
    expect(h.animals.length).toBe(2);
    tend(4);
    expect(h.animals.length).toBe(3);
    const baby = h.animals[2];
    expect(isBaby(s, baby)).toBe(true);
    expect(baby.name).toBeTruthy();
    expect(s.babies).toEqual(['zebra']);
    expect(s.babyCount).toBe(1);
    expect(s.news?.animalId).toBe(baby.id);
    tend(T.babyGrow + 1);
    expect(isBaby(s, baby)).toBe(false);
  });

  it('gives fast breeders bigger litters than slow ones', () => {
    const fast = pair('meerkat'), slow = pair('elephant');
    fast.tend(SPECIES.meerkat.wait + 2);
    slow.tend(SPECIES.meerkat.wait + 2);
    expect(fast.h.animals.length).toBeGreaterThanOrEqual(2 + SPECIES.meerkat.litter[0]);
    expect(slow.h.animals.length).toBe(2);
    slow.tend(SPECIES.elephant.wait);
    expect(slow.h.animals.length).toBe(3);
  });

  it('lays eggs that are not company, do not count as hearts, and hatch later', () => {
    const { s, h, sp, tend } = pair('penguin');
    tend(sp.wait + 1);
    const egg = h.animals[2];
    expect(egg.egg).toBeGreaterThan(0);
    expect(hearts(h, egg)).toBe(0);
    expect(s.babyCount).toBe(0);
    expect(s.events).toContain('egg');
    tend(sp.hatch - 3);
    expect(egg.egg).toBeGreaterThan(0);
    tend(5);
    expect(egg.egg).toBeUndefined();
    expect(isBaby(s, egg)).toBe(true);
    expect(s.babyCount).toBe(1);
  });

  it('only warms an egg while the habitat is happy, and never starts a second clutch', () => {
    const { s, h, sp, tend } = pair('penguin');
    tend(sp.wait + 1);
    const left = h.animals[2].egg!;
    h.food = null; // one heart for food is gone; a buddy and the biome still give two
    h.bowl = 0;
    h.biome = 'grass'; // now one heart: too few to warm an egg
    run(s, 30);
    expect(h.animals[2].egg).toBe(left);
    expect(h.animals.filter(a => a.egg != null).length).toBe(1);
  });

  it('has no young when hearts drop or the habitat is full', () => {
    const a = pair('zebra');
    run(a.s, SPECIES.zebra.wait + 30); // nobody refills the bowl
    expect(a.h.animals.length).toBe(2);

    const b = pair('zebra');
    for (let i = 2; i < T.habMax; i++) addAnimal(b.s, b.id, 'zebra');
    b.tend(SPECIES.zebra.wait * 2);
    expect(b.h.animals.length).toBe(T.habMax);
  });

  it('keeps eggs and babies from getting sick', () => {
    const { s, h, sp, tend } = pair('zebra');
    tend(sp.wait + 1);
    h.biome = 'sand';
    h.food = null;
    h.bowl = 0;
    h.animals.splice(1, 1); // one adult and the baby, who still counts as company
    h.poops = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }]; // and a mess takes the last heart
    run(s, T.sickAfter + 5);
    expect(h.animals[0].status).toBe('sick');
    expect(h.animals[1].status).toBe('ok');
  });

  it('lets a baby ask for care, rewards an answer, and shrugs off being ignored', () => {
    const { s, id, h, sp, tend } = pair('zebra');
    expect(careFor(s, id)).toBe(false);
    tend(sp.wait + 1 + T.careFirst + 1);
    const baby = h.animals[2];
    expect(baby.want).toBeGreaterThan(0);
    const before = s.stars;
    expect(careFor(s, id)).toBe(true);
    expect(s.stars).toBe(before + T.careStars);
    expect(baby.want).toBe(0);
    expect(careFor(s, id)).toBe(false);
    // The next request is simply left alone.
    let asked = false;
    for (let i = 0; i < 1500 && !asked; i++) { tend(T.step); asked = (baby.want ?? 0) > 0; }
    expect(asked).toBe(true);
    tend(T.careWait + 1);
    expect(baby.want).toBeLessThanOrEqual(0);
    expect(baby.status).toBe('ok');
    expect(hearts(h, baby)).toBe(3);
  });

  it('pays a bonus when visitors see a baby', () => {
    const plain = zebraZoo(), cute = zebraZoo();
    for (const z of [plain, cute]) { z.s.goal = 99; z.s.eventT = 9999; }
    cute.h.animals.push({ id: 999, species: 'zebra', status: 'ok', zero: 0, sick: 0, boost: 0, born: 0, careT: 999 });
    run(plain.s, 9);
    run(cute.s, 9);
    expect(cute.s.visitors.some(p => p.bubble === 'aww')).toBe(true);
    run(plain.s, 3);
    run(cute.s, 3);
    expect(cute.s.wows).toBe(plain.s.wows);
    expect(cute.s.wows).toBeGreaterThan(0);
    expect(cute.s.stars - plain.s.stars).toBe(cute.s.wows * T.babyBonus);
  });

  it('offers a quick release only when an animal is ready and two would stay behind', () => {
    const { s, id, h, sp, tend } = pair('zebra');
    tend(T.wildAfter - 20);
    h.animals.splice(2); // no babies yet in this test
    expect(releasable(s, h)).toBeUndefined(); // only two animals
    expect(release(s, id)).toBe(false);
    addAnimal(s, id, 'zebra');
    expect(releasable(s, h)).toBeUndefined(); // three now, but nobody has lived here long enough
    tend(25);
    h.animals.splice(3);
    const oldest = h.animals[0];
    expect(releasable(s, h)).toBe(oldest); // the longest resident goes first
    const before = s.stars;
    expect(release(s, id)).toBe(true);
    expect(s.stars).toBe(before + Math.max(T.releaseStars, Math.round(sp.unlock * T.releaseShare)));
    expect(s.released).toEqual(['zebra']);
    expect(s.releaseCount).toBe(1);
    expect(h.animals.includes(oldest)).toBe(false);
    expect(release(s, id)).toBe(false); // two are left
  });

  it('releases any grown animal the player picks, and pays only for one that is ready', () => {
    const { s, id, h, sp, tend } = pair('zebra');
    const [first, second] = h.animals;
    expect(wildReady(s, first)).toBe(false);
    expect(releasePrize(s, first)).toBe(0);
    const before = s.stars;
    expect(release(s, id, first.id)).toBe(true); // just arrived: it leaves, but earns nothing
    expect(s.stars).toBe(before);
    expect(s.releaseCount).toBe(0);
    expect(s.released).toEqual([]);
    tend(T.wildAfter + 1);
    expect(releasePrize(s, second)).toBe(Math.max(T.releaseStars, Math.round(sp.unlock * T.releaseShare)));
    expect(release(s, id, second.id)).toBe(true); // down to the last animal is allowed
    expect(s.stars).toBeGreaterThan(before);
    expect(h.animals.length).toBe(0);
    expect(release(s, id, 12345)).toBe(false);
  });

  it('never releases a baby, an egg, or a sick animal', () => {
    const { s, id, h, sp, tend } = pair('zebra');
    tend(sp.wait + 1);
    const baby = h.animals[2];
    expect(release(s, id, baby.id)).toBe(false);
    h.animals[0].status = 'sick';
    expect(release(s, id, h.animals[0].id)).toBe(false);
    const eggs = pair('penguin');
    eggs.tend(eggs.sp.wait + 1);
    expect(release(eggs.s, eggs.id, eggs.h.animals[2].id)).toBe(false);
    expect(h.animals.length).toBe(3);
  });

  it('pays more for a golden animal and records the species', () => {
    const { s, id, h, tend } = pair('lion');
    let gold;
    for (let i = 0; i < 60 && !gold; i++) {
      tend(SPECIES.lion.wait + 2);
      gold = h.animals.find(a => a.rare);
      if (!gold) h.animals.splice(2); // clear the litter and try again
    }
    expect(gold).toBeTruthy();
    expect(s.rares).toEqual(['lion']);
    h.animals.splice(2);
    h.animals.push(gold!);
    gold!.born = -T.babyGrow; // grown
    const before = s.stars;
    release(s, id);
    expect(s.stars - before).toBe(Math.max(T.releaseStars, Math.round(SPECIES.lion.unlock * T.releaseShare)) * T.rareTimes);
  });

  it('renames an animal and keeps the old name if the new one is blank', () => {
    const { s, id, h, sp, tend } = pair('zebra');
    tend(sp.wait + 1);
    const baby = h.animals[2];
    renameAnimal(s, id, baby.id, '  Stripey  ');
    expect(baby.name).toBe('Stripey');
    renameAnimal(s, id, baby.id, '   ');
    expect(baby.name).toBe('Stripey');
  });

  it('counts babies and releases toward their goal cards', () => {
    const { s, id, sp, tend } = pair('zebra');
    s.goal = GOALS.findIndex(g => g.kind === 'babies');
    expect(goalProgress(s)).toEqual([0, 1]);
    tend(sp.wait + 1);
    expect(s.goal).toBe(GOALS.findIndex(g => g.kind === 'babies') + 1);
    s.goal = GOALS.findIndex(g => g.kind === 'release');
    tend(T.babyGrow + 1);
    release(s, id);
    step(s);
    expect(s.goal).toBe(GOALS.findIndex(g => g.kind === 'release') + 1);
  });
});

describe('events', () => {
  it('starts an event only in a zoo with hearts', () => {
    const empty = newState();
    run(empty, T.firstEvent + 5);
    expect(empty.event).toBeNull();
    const { s } = zebraZoo();
    run(s, T.firstEvent + 1);
    expect(s.event).not.toBeNull();
  });

  it('awards stars for catching the monkey, and only on a hit', () => {
    const { s } = zebraZoo(false);
    s.event = { kind: 'monkey', left: 40, total: 40, x: 12, y: 21, tx: 12, ty: 21 };
    const before = s.stars;
    expect(catchMonkey(s, 18, 28)).toBe(false);
    expect(catchMonkey(s, 12.3, 21.2)).toBe(true);
    expect(s.stars).toBe(before + T.monkeyStars);
    expect(s.event).toBeNull();
  });

  it('washes visitors out in the rain and lets nobody in until it stops', () => {
    const { s, id } = zebraZoo();
    placeStand(s, GATE.x + 1, 27);
    s.goal = 99;
    s.eventT = 9999;
    run(s, 24); // a few visitors are in by now
    expect(s.visitors.length).toBeGreaterThan(0);
    const wows = s.wows, stars = s.stars;
    s.event = null;
    s.eventT = 0;
    // Force the next event to be rain, however the dice fall.
    for (let i = 0; i < 400 && kindNow(s) !== 'rain'; i++) { s.event = null; s.eventT = 0; step(s); }
    expect(kindNow(s)).toBe('rain');
    expect(s.visitors.every(p => p.goal === 'exit')).toBe(true);
    expect(s.visitors.some(p => p.bubble === '☔')).toBe(true);
    (s.event as unknown as { left: number }).left = T.rainSecs;
    run(s, 10);
    expect(s.visitors.length).toBe(0); // they hurried out
    refill(s, id);
    run(s, T.rainSecs - 11);
    expect(kindNow(s)).toBe('rain');
    expect(s.visitors.length).toBe(0); // and nobody came
    expect(s.stars).toBe(stars);
    expect(s.visitors.every(p => !p.drank)).toBe(true); // no more sheltering at stores
    run(s, 3);
    expect(s.event).toBeNull();
    refill(s, id);
    run(s, 25);
    expect(s.visitors.length).toBeGreaterThan(0); // the sun is out, visitors are back
    expect(s.wows).toBeGreaterThan(wows);
  });

  it('brings visitors faster during a school trip', () => {
    const a = zebraZoo(), b = zebraZoo();
    b.s.event = { kind: 'trip', left: 60, total: 60, x: 0, y: 0, tx: 0, ty: 0 };
    a.s.eventT = b.s.eventT = 9999;
    run(a.s, 50);
    run(b.s, 50);
    expect(b.s.wows).toBeGreaterThan(a.s.wows);
  });
});

describe('save migration', () => {
  it('loads a version 1 save and fills in the new fields', () => {
    const { s } = zebraZoo();
    run(s, 20);
    const old = JSON.parse(exportSave(s));
    old.version = 1;
    for (const k of ['journal', 'event', 'eventT', 'events', 'seenStars', 'muted', 'decor', 'staff', 'babies', 'released', 'rares', 'babyCount', 'releaseCount', 'news']) delete old.state[k];
    old.state.keeper = { x: 14, y: 29, habId: 0, px: 0, py: 0, wait: 0 };
    for (const h of old.state.habitats) {
      for (const k of ['loveT', 'hits', 'hitT', 'name']) delete h[k];
      for (const a of h.animals) delete a.name;
    }
    old.state.stands = [{ id: 900, x: 10, y: 28 }];
    for (const p of old.state.visitors) for (const k of ['stops', 'fresh', 'wows']) delete p[k];
    const loaded = importSave(JSON.stringify(old))!;
    expect(loaded.habitats.length).toBe(1);
    expect(loaded.habitats[0].loveT).toBe(0);
    expect(loaded.journal).toEqual([]);
    expect(loaded.decor).toEqual([]);
    expect([loaded.babies, loaded.released, loaded.babyCount, loaded.news]).toEqual([[], [], 0, null]);
    expect(loaded.staff).toEqual([{ role: 'scoop', x: 14, y: 29, habId: 0, px: 0, py: 0, wait: 0 }]);
    expect('keeper' in loaded).toBe(false);
    expect(loaded.habitats[0].hits).toBe(0);
    expect(loaded.habitats[0].name).toBe('');
    expect(loaded.habitats[0].animals.every(a => !!a.name)).toBe(true);
    expect(loaded.stands[0].kind).toBe('drink');
    expect(loaded.visitors.every(p => Array.isArray(p.stops))).toBe(true);
    expect(loaded.stars).toBe(s.stars);
    step(loaded); // still runs
    expect(importSave('{"version":99,"state":{"habitats":[],"stars":0}}')).toBeNull();
  });
});

describe('the smash tool', () => {
  it('knocks down paths, stands, and decorations in one hit', () => {
    const { s } = zebraZoo();
    placeStand(s, 10, 28);
    placeDecor(s, 11, 28, 'bench');
    expect(smashAt(s, 10, 28)).toBe('stand');
    expect(smashAt(s, 11, 28)).toBe('decor');
    expect(s.stands.length + s.decor.length).toBe(0);
  });

  it('takes three hits to knock down a habitat', () => {
    const { s } = zebraZoo();
    expect(smashAt(s, 13, 22)).toBe('crack');
    expect(smashAt(s, 14, 23)).toBe('crack');
    expect(s.habitats[0].animals.length).toBe(2); // nobody is hurt by a crack
    expect(smashAt(s, 15, 24)).toBe('habitat');
    expect(s.habitats.length).toBe(0);
  });

  it('mends a cracked habitat that is left alone', () => {
    const { s } = zebraZoo();
    smashAt(s, 13, 22);
    smashAt(s, 13, 22);
    run(s, T.smashReset + 1);
    expect(s.habitats[0].hits).toBe(0);
    expect(smashAt(s, 13, 22)).toBe('crack');
  });
});

describe('decorations', () => {
  it('places only on free tiles and respects unlocks', () => {
    const { s } = zebraZoo();
    expect(placeDecor(s, 14, 23, 'bench')).toBe(false); // inside the habitat
    expect(placeDecor(s, GATE.x, 27, 'bench')).toBe(false); // on the path
    expect(placeDecor(s, 10, 28, 'fountain')).toBe(false); // locked
    expect(placeDecor(s, 10, 28, 'bench')).toBe(true);
    expect(placeDecor(s, 10, 28, 'flowers')).toBe(false); // taken
    expect(setPath(s, 10, 28)).toBe(false);
  });

  it('brightens only habitats within range', () => {
    const { s, h } = zebraZoo();
    placeDecor(s, 20, 29, 'bench');
    expect(boosted(s, h)).toBe(false);
    placeDecor(s, 18, 22, 'bench'); // two tiles from the right edge
    expect(boosted(s, h)).toBe(true);
  });

  it('adds a bonus star to each wow', () => {
    const plain = zebraZoo(), fancy = zebraZoo();
    placeDecor(fancy.s, 12, 26, 'flowers');
    plain.s.goal = fancy.s.goal = 99; // no goal stars in this count
    run(plain.s, 12);
    run(fancy.s, 12);
    expect(plain.s.wows).toBeGreaterThan(0);
    expect(fancy.s.wows).toBe(plain.s.wows);
    expect(plain.s.stars).toBe(plain.s.wows * T.wowStars);
    expect(fancy.s.stars).toBe(fancy.s.wows * (T.wowStars + T.decorBonus));
  });
});

describe('habitat names', () => {
  it('starts unnamed, then keeps a tidy name through a save', () => {
    const { s, id, h } = zebraZoo();
    expect(h.name).toBe('');
    expect(renameHabitat(s, id, '  Stripe   Town  ')).toBe(true);
    expect(h.name).toBe('Stripe Town');
    expect(importSave(exportSave(s))!.habitats[0].name).toBe('Stripe Town');
    expect(renameHabitat(s, 9999, 'Nope')).toBe(false);
  });

  it('cuts long names to fit the sign and allows clearing', () => {
    const { s, id, h } = zebraZoo();
    renameHabitat(s, id, 'The Extremely Long Zebra Palace');
    expect(h.name.length).toBeLessThanOrEqual(T.nameMax);
    expect(h.name).toBe('The Extremely');
    renameHabitat(s, id, '   ');
    expect(h.name).toBe('');
  });
});

describe('zookeepers', () => {
  const SPOTS = [[9, 20], [14, 20], [9, 25], [16, 25], [5, 20], [20, 20], [5, 25], [20, 25]];
  function zoo(n: number, fed = false) {
    const s = newState(3);
    s.stars = 1e6; // land for eight habitats
    s.seenStars = 1e6;
    s.eventT = 9999;
    const ids = SPOTS.slice(0, n).map(([x, y]) => {
      const id = placeHabitat(s, x, y, 'grass');
      addAnimal(s, id, 'zebra');
      if (fed) setFood(s, id, 'hay');
      return id;
    });
    return { s, ids };
  }
  const count = (s: State, role: string) => s.staff.filter(k => k.role === role).length;

  it('sends nobody to a zoo with fewer than three habitats', () => {
    const { s } = zoo(2);
    run(s, T.poopEvery * 2 + 5);
    expect(s.staff).toEqual([]);
    expect(s.habitats.every(h => h.poops.length === 2)).toBe(true);
  });

  it('sends a scooper at the third habitat, who keeps every habitat clean', () => {
    const { s } = zoo(3);
    step(s);
    expect(count(s, 'scoop')).toBe(1);
    expect(s.events).toContain('unlock');
    run(s, T.poopEvery * 6);
    // Without her, each habitat would hold six poops by now.
    expect(s.habitats.every(h => h.poops.length <= 1)).toBe(true);
  });

  it('clears a mess that was there before she came', () => {
    const { s, ids } = zoo(2);
    run(s, T.poopEvery * 4 + 1);
    expect(s.habitats[0].poops.length).toBe(4);
    placeHabitat(s, 9, 25, 'grass');
    run(s, 40);
    expect(s.habitats.find(h => h.id === ids[0])!.poops.length).toBe(0);
    expect(s.habitats.find(h => h.id === ids[1])!.poops.length).toBe(0);
  });

  it('sends more scoopers and a feeder as the zoo grows', () => {
    const { s } = zoo(6);
    step(s);
    step(s);
    expect(count(s, 'scoop')).toBe(Math.floor(6 / T.keeperAt));
    expect(count(s, 'feed')).toBe(Math.floor(6 / T.feederAt));
    expect(zooCount(T.feederAt - 1)).toBe(0);
    function zooCount(n: number) {
      const z = zoo(n);
      step(z.s);
      return count(z.s, 'feed');
    }
  });

  it('has the feeder keep bowls filled, but only with food the player chose', () => {
    const { s, ids } = zoo(6, true);
    s.habitats[0].food = null; // the player never picked a food here
    s.habitats[0].bowl = 0;
    run(s, T.bowlSecs * 3);
    expect(s.habitats.filter(h => h.id !== ids[0]).every(h => h.bowl > 0)).toBe(true);
    expect(s.habitats[0].bowl).toBe(0);
    expect(s.habitats[0].food).toBeNull();
  });

  it('keeps its keepers after a habitat is smashed, and through a save', () => {
    const { s } = zoo(3);
    step(s);
    for (let i = 0; i < T.smashHits; i++) smashAt(s, 9, 25);
    expect(s.habitats.length).toBe(2);
    run(s, T.poopEvery * 3);
    expect(count(s, 'scoop')).toBe(1);
    expect(s.habitats.every(h => h.poops.length <= 1)).toBe(true);
    expect(importSave(exportSave(s))!.staff.length).toBe(1);
  });
});

describe('pacing rules', () => {
  it('caps how many habitats can wow one visitor, with one more after a drink', () => {
    const s = newState(5);
    s.stars = 1e6;
    s.seenStars = 1e6;
    s.goal = 99;
    s.eventT = 9999;
    for (const [x, y] of [[5, 21], [9, 21], [15, 21], [19, 21], [5, 26], [9, 26]]) {
      const id = placeHabitat(s, x, y, 'grass');
      addAnimal(s, id, 'zebra');
      addAnimal(s, id, 'zebra');
      setFood(s, id, 'hay');
    }
    for (let x = 5; x <= 23; x++) setPath(s, x, 25);
    for (let y = 26; y < GATE.y; y++) setPath(s, GATE.x, y);
    placeStand(s, 15, 26, 'drink');
    let most = 0, mostDry = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 500 === 0) for (const h of s.habitats) { h.bowl = T.bowlSecs; h.poops = []; }
      step(s);
      for (const p of s.visitors) {
        most = Math.max(most, p.wows);
        if (!p.drank) mostDry = Math.max(mostDry, p.wows);
      }
    }
    expect(mostDry).toBe(T.wowsMax);
    expect(most).toBe(T.wowsMax + T.wowsAfterDrink);
  });

  it('never unlocks an animal before its habitat, food, and toy', () => {
    for (const sp of Object.values(SPECIES)) {
      expect(BIOMES[sp.biome].unlock).toBeLessThanOrEqual(sp.unlock);
      expect(FOODS[sp.food].unlock).toBeLessThanOrEqual(sp.unlock);
      if (sp.friend !== 'buddy') expect(ITEMS[sp.friend].unlock).toBeLessThanOrEqual(sp.unlock);
    }
  });
});

describe('stores and activities', () => {
  /** A zebra zoo with no goal stars and no events, so stars come only from visitors. */
  const BASE = 1e6; // enough stars that everything is unlocked
  function quiet() {
    const z = zebraZoo();
    z.s.goal = 99;
    z.s.eventT = 9999;
    z.s.stars = BASE;
    z.s.seenStars = BASE;
    return z;
  }

  it('locks stores and activities until their star count', () => {
    const s = newState();
    expect(placeStand(s, 10, 28, 'carousel')).toBe(false);
    expect(placeStand(s, 10, 28, 'drink')).toBe(true);
    s.stars = SHOPS.carousel.unlock;
    expect(placeStand(s, 11, 28, 'carousel')).toBe(true);
    expect(s.stands.map(st => st.kind)).toEqual(['drink', 'carousel']);
  });

  it('earns a star when a visitor stops for a treat or an activity', () => {
    const plain = quiet(), fun = quiet();
    placeStand(fun.s, GATE.x + 1, 27, 'playground');
    run(plain.s, 30);
    run(fun.s, 30);
    expect(fun.s.wows).toBeGreaterThan(0);
    expect(fun.s.stars - BASE - fun.s.wows * T.wowStars).toBeGreaterThan(0); // stars beyond the wows
    expect(plain.s.stars - BASE - plain.s.wows * T.wowStars).toBe(0);
    expect(fun.s.visitors.some(p => p.stops.includes('playground'))).toBe(true);
  });

  it('lets each visitor enjoy a kind once, up to the stop limit', () => {
    const { s } = quiet();
    placeStand(s, GATE.x + 1, 27, 'icecream');
    placeStand(s, GATE.x - 1, 27, 'icecream');
    placeStand(s, GATE.x + 1, 26, 'playground');
    placeStand(s, GATE.x - 1, 26, 'snack');
    placeStand(s, GATE.x + 1, 28, 'gift');
    let most = 0;
    for (let i = 0; i < 550; i++) {
      step(s);
      for (const p of s.visitors) {
        expect(new Set(p.stops).size).toBe(p.stops.length);
        most = Math.max(most, p.stops.length);
      }
    }
    expect(most).toBe(T.stopsMax);
  });

  it('does not count ice cream as a drink', () => {
    const { s } = quiet();
    placeStand(s, GATE.x + 1, 27, 'icecream');
    run(s, T.thirstyAt + 12);
    expect(s.visitors.every(p => !p.drank)).toBe(true);
  });

  it('can rain on a zoo with no stores at all', () => {
    const { s } = quiet();
    const seen = new Set<string>();
    for (let i = 0; i < 300 && !seen.has('rain'); i++) {
      s.event = null;
      s.eventT = 0;
      step(s);
      const k = kindNow(s);
      if (k) seen.add(k);
    }
    expect(s.stands.length).toBe(0);
    expect(seen.has('rain')).toBe(true);
  });

  it('carries on when the stand a visitor is walking to gets smashed', () => {
    const { s } = quiet();
    placeStand(s, GATE.x + 1, 26, 'playground');
    run(s, 9.5);
    smashAt(s, GATE.x + 1, 26);
    run(s, 20);
    expect(s.visitors.every(p => p.stops.length === 0)).toBe(true);
    expect(s.wows).toBeGreaterThan(0);
  });
});

describe('the next unlock', () => {
  it('points at the cheapest thing still locked and ends when nothing is', () => {
    const s = newState();
    const first = nextUnlock(s)!;
    expect(first.at).toBeGreaterThan(0);
    expect(first.from).toBe(0);
    s.stars = first.at;
    const second = nextUnlock(s)!;
    expect(second.at).toBeGreaterThan(first.at);
    expect(second.from).toBe(first.at);
    s.stars = 1e9;
    expect(nextUnlock(s)).toBeNull();
  });
});

describe('care requests', () => {
  it('never has more than a couple of babies asking at once', () => {
    const s = newState(2);
    s.stars = 1e6;
    s.seenStars = 1e6;
    s.goal = 99;
    s.eventT = 9999;
    for (const [x, y] of [[5, 21], [9, 21], [15, 21], [19, 21]]) {
      const id = placeHabitat(s, x, y, 'sand');
      addAnimal(s, id, 'meerkat');
      addAnimal(s, id, 'meerkat');
      setFood(s, id, 'bugs');
      addItem(s, id, 'tunnel');
    }
    let most = 0, babies = 0;
    for (let i = 0; i < 4000; i++) {
      if (i % 50 === 0) for (const h of s.habitats) { h.bowl = T.bowlSecs; h.poops = []; }
      step(s);
      let now = 0;
      for (const h of s.habitats) for (const a of h.animals) if ((a.want ?? 0) > 0) now++;
      most = Math.max(most, now);
      babies = Math.max(babies, s.babyCount);
    }
    expect(babies).toBeGreaterThan(6);
    expect(most).toBe(T.careAtOnce);
  });
});

describe('animal names', () => {
  it('names every animal on arrival, without repeats in a habitat', () => {
    const s = newState(4);
    const id = placeHabitat(s, 13, 22, 'grass');
    for (let i = 0; i < T.habMax; i++) addAnimal(s, id, 'zebra');
    const names = s.habitats[0].animals.map(a => a.name);
    expect(names.every(n => !!n)).toBe(true);
    expect(new Set(names).size).toBe(T.habMax);
  });

  it('lets the player rename any animal, and keeps the name through a save', () => {
    const { s, id, h } = zebraZoo();
    const a = h.animals[0];
    expect(renameAnimal(s, id, a.id, 'Captain Stripes')).toBe(true);
    expect(a.name).toBe('Captain Stripe'); // cut to fit, like habitat names
    expect(importSave(exportSave(s))!.habitats[0].animals[0].name).toBe('Captain Stripe');
    expect(renameAnimal(s, id, 99999, 'Nobody')).toBe(false);
  });
});

describe('water', () => {
  it('runs dry after a while, costs a heart, and comes back with a refill', () => {
    const { s, id, h } = zebraZoo(false);
    s.eventT = 9999;
    const keepFed = (secs: number) => { for (let i = 0; i < secs * 10; i++) { h.bowl = T.bowlSecs; h.poops = []; for (const a of h.animals) a.muddy = false; step(s); } };
    keepFed(T.waterSecs - 2);
    expect(troubles(h).thirsty).toBe(false);
    expect(hearts(h, h.animals[0])).toBe(3);
    keepFed(3);
    expect(troubles(h).thirsty).toBe(true);
    expect(hearts(h, h.animals[0])).toBe(2);
    expect(water(s, id)).toBe(true);
    expect(hearts(h, h.animals[0])).toBe(3);
    expect(water(s, id)).toBe(false); // already full
  });

  it('does not drain an empty habitat, and fills the trough when the first animal arrives', () => {
    const s = newState();
    const id = placeHabitat(s, 13, 22, 'grass');
    const h = s.habitats[0];
    run(s, 30);
    expect(h.water).toBe(T.waterSecs);
    h.water = 0;
    addAnimal(s, id, 'zebra');
    expect(h.water).toBe(T.waterSecs);
  });
});

describe('washing', () => {
  function muddyZoo() {
    const { s, id, h } = zebraZoo(false);
    s.eventT = 9999;
    for (let i = 0; i < T.mudAfter * 13 + 10; i++) { h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; step(s); }
    return { s, id, h };
  }

  it('gets one animal muddy at a time, which costs only that animal a heart', () => {
    const { h } = muddyZoo();
    const dirty = h.animals.filter(a => a.muddy);
    expect(dirty.length).toBe(1);
    expect(troubles(h).muddy).toBe(true);
    expect(hearts(h, dirty[0])).toBe(2);
    expect(hearts(h, h.animals.find(a => !a.muddy)!)).toBe(3);
  });

  it('washes an animal in a few taps and pays a star', () => {
    const { s, id, h } = muddyZoo();
    const a = h.animals.find(a => a.muddy)!;
    const before = s.stars;
    for (let i = 1; i < T.scrubTaps; i++) expect(scrub(s, id, a.id)).toBe('scrub');
    expect(a.muddy).toBe(true);
    expect(scrub(s, id, a.id)).toBe('clean');
    expect(a.muddy).toBe(false);
    expect(s.stars).toBe(before + T.washStars);
    expect(hearts(h, a)).toBe(3);
    expect(scrub(s, id, a.id)).toBeNull(); // nothing to wash
    expect(s.events).toContain('wash');
  });

  it('adds up small rubs the same as taps', () => {
    const { s, id, h } = muddyZoo();
    const a = h.animals.find(a => a.muddy)!;
    let n = 0;
    while (scrub(s, id, a.id, 0.12) === 'scrub') n++;
    expect(a.muddy).toBe(false);
    expect(n).toBe(8); // nine rubs of 0.12 pass 1
  });

  it('never muddies a baby', () => {
    const { s, h } = zebraZoo(false);
    s.eventT = 9999;
    const baby = { id: 999, species: 'zebra' as const, status: 'ok' as const, zero: 0, sick: 0, boost: 0, born: 0, careT: 9999 };
    h.animals = [baby];
    run(s, T.babyGrow - 5);
    expect(baby).not.toHaveProperty('muddy');
  });
});

describe('crowding', () => {
  it('costs a heart above the limit, and a release puts it right', () => {
    const { s, id, h } = zebraZoo(false);
    for (let i = 2; i < T.crowdAt; i++) addAnimal(s, id, 'zebra');
    expect(troubles(h).crowded).toBe(false);
    expect(hearts(h, h.animals[0])).toBe(3);
    addAnimal(s, id, 'zebra');
    expect(troubles(h).crowded).toBe(true);
    expect(h.animals.every(a => hearts(h, a) === 2)).toBe(true);
    expect(release(s, id, h.animals[4].id)).toBe(true);
    expect(hearts(h, h.animals[0])).toBe(3);
  });

  it('does not count eggs or dead animals as taking up room', () => {
    const { h } = zebraZoo(false);
    for (let i = 0; i < 2; i++) h.animals.push({ id: 900 + i, species: 'zebra', status: 'ok', zero: 0, sick: 0, boost: 0 });
    h.animals.push({ id: 950, species: 'zebra', status: 'ok', zero: 0, sick: 0, boost: 0, egg: 50 });
    h.animals.push({ id: 951, species: 'zebra', status: 'dead', zero: 0, sick: 0, boost: 0 });
    expect(h.animals.length).toBe(6);
    expect(troubles(h).crowded).toBe(false);
  });

  it('stops a family growing once the habitat is crowded', () => {
    const s = newState(5);
    s.stars = 1e6; s.seenStars = 1e6; s.goal = 99; s.eventT = 9999;
    const id = placeHabitat(s, 13, 22, 'grass');
    for (let i = 0; i < T.crowdAt + 1; i++) addAnimal(s, id, 'zebra');
    setFood(s, id, 'hay');
    const h = s.habitats[0];
    for (let i = 0; i < (SPECIES.zebra.wait + 30) * 10; i++) {
      h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; for (const a of h.animals) a.muddy = false;
      step(s);
    }
    expect(h.animals.length).toBe(T.crowdAt + 1);
  });
});

describe('weather', () => {
  const forceEvent = (s: State, kind: string) => {
    for (let i = 0; i < 600 && kindNow(s) !== kind; i++) { s.event = null; s.eventT = 0; step(s); }
    expect(kindNow(s)).toBe(kind);
  };

  it('keeps weather gear locked until its price, and allows one of each per habitat', () => {
    const { s, id, h } = zebraZoo(false);
    expect(addGear(s, id, 'cover')).toBe(false);
    s.stars = GEAR.cover.unlock;
    expect(addGear(s, id, 'cover')).toBe(true);
    expect(addGear(s, id, 'cover')).toBe(false);
    expect(addGear(s, id, 'sprinkler')).toBe(false);
    s.stars = GEAR.sprinkler.unlock;
    expect(addGear(s, id, 'sprinkler')).toBe(true);
    expect(h.gear).toEqual(['cover', 'sprinkler']);
  });

  it('muddies animals caught in the rain, unless the habitat has a cover', () => {
    const s = newState(4);
    s.stars = 1e6; s.seenStars = 1e6; s.goal = 99;
    const open = placeHabitat(s, 9, 22, 'grass'), dry = placeHabitat(s, 15, 22, 'grass');
    for (const id of [open, dry]) { addAnimal(s, id, 'zebra'); addAnimal(s, id, 'zebra'); setFood(s, id, 'hay'); }
    addGear(s, dry, 'cover');
    forceEvent(s, 'rain');
    const [a, b] = s.habitats;
    expect(a.animals.every(x => x.muddy)).toBe(true);
    expect(b.animals.some(x => x.muddy)).toBe(false);
  });

  it('makes animals hot and thirsty in a heat wave, unless the habitat has a sprinkler', () => {
    const s = newState(4);
    s.stars = 1e6; s.seenStars = 1e6; s.goal = 99;
    const bare = placeHabitat(s, 9, 22, 'grass'), cool = placeHabitat(s, 15, 22, 'grass');
    for (const id of [bare, cool]) { addAnimal(s, id, 'zebra'); addAnimal(s, id, 'zebra'); setFood(s, id, 'hay'); }
    addGear(s, cool, 'sprinkler');
    forceEvent(s, 'heat');
    const [a, b] = s.habitats;
    for (const h of [a, b]) { h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; for (const x of h.animals) x.muddy = false; }
    run(s, 10);
    expect(troubles(a).hot).toBe(true);
    expect(troubles(b).hot).toBe(false);
    expect(hearts(a, a.animals[0])).toBe(2);
    expect(hearts(b, b.animals[0])).toBe(3);
    expect(T.waterSecs - a.water).toBeCloseTo(10 * T.heatDrain, 0);
    expect(T.waterSecs - b.water).toBeCloseTo(10, 0);
    run(s, T.heatSecs);
    expect(s.event).toBeNull();
    expect(troubles(a).hot).toBe(false); // the heat passes
  });
});

describe('care keepers', () => {
  const SPOTS = [[9, 20], [14, 20], [9, 25], [16, 25], [5, 20], [20, 20]];
  function zoo(n: number) {
    const s = newState(3);
    s.stars = 1e6; s.seenStars = 1e6; s.eventT = 9999; s.goal = 99;
    SPOTS.slice(0, n).forEach(([x, y]) => {
      const id = placeHabitat(s, x, y, 'grass');
      addAnimal(s, id, 'zebra');
      addAnimal(s, id, 'zebra');
      setFood(s, id, 'hay');
    });
    return s;
  }

  it('has feeders top up water as well as food', () => {
    const s = zoo(T.feederAt);
    run(s, T.waterSecs * 2);
    expect(s.staff.some(k => k.role === 'feed')).toBe(true);
    expect(s.habitats.every(h => h.water > 0 && h.bowl > 0)).toBe(true);
  });

  it('sends a groomer at the fifth habitat, who washes without earning stars', () => {
    const few = zoo(T.groomerAt - 1), many = zoo(T.groomerAt);
    step(few);
    step(many);
    expect(few.staff.some(k => k.role === 'wash')).toBe(false);
    expect(many.staff.filter(k => k.role === 'wash').length).toBe(1);
    for (const h of many.habitats) h.animals[0].muddy = true;
    const before = many.stars;
    run(many, 40);
    expect(many.habitats.some(h => h.animals.some(a => a.muddy))).toBe(false);
    expect(many.events).toContain('wash');
    expect(many.stars).toBe(before); // no paths, so no visitors: any change would be the groomer's
  });
});

describe('families and care troubles', () => {
  it('lets a muddy pair still start a family, and only pauses the wait in a heat wave', () => {
    const s = newState(9);
    s.stars = 1e6; s.seenStars = 1e6; s.goal = 99; s.eventT = 9999;
    const id = placeHabitat(s, 13, 22, 'grass');
    addAnimal(s, id, 'zebra');
    addAnimal(s, id, 'zebra');
    setFood(s, id, 'hay');
    const h = s.habitats[0];
    const tend = (secs: number) => { for (let i = 0; i < secs * 10; i++) { h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; step(s); } };
    for (const a of h.animals) a.muddy = true;
    tend(20);
    expect(h.loveT).toBeGreaterThan(19);
    s.event = { kind: 'heat', left: 10, total: 10, x: 0, y: 0, tx: 0, ty: 0 };
    tend(5);
    expect(h.loveT).toBeGreaterThan(19); // paused, not lost
    expect(h.loveT).toBeLessThan(21);
    tend(10);
    h.water = 0;
    step(s);
    expect(h.loveT).toBe(0); // a dry trough starts the wait over
  });
});

describe('care save migration', () => {
  it('gives an older save full troughs, no gear, and clean animals', () => {
    const { s } = zebraZoo();
    run(s, 10);
    const old = JSON.parse(exportSave(s));
    for (const h of old.state.habitats) {
      for (const k of ['water', 'mudT', 'gear', 'hot']) delete h[k];
      for (const a of h.animals) delete a.since;
    }
    const loaded = importSave(JSON.stringify(old))!;
    const h = loaded.habitats[0];
    expect([h.water, h.mudT, h.gear, h.hot]).toEqual([T.waterSecs, T.mudAfter, [], false]);
    expect(hearts(h, h.animals[0])).toBe(3);
    run(loaded, 5); // and the zoo runs on
    expect(loaded.habitats[0].water).toBeLessThan(T.waterSecs);
  });
});

describe('twelve more animals', () => {
  const NEW: SpeciesId[] = ['tiger', 'hippo', 'rhino', 'kangaroo', 'koala', 'sloth', 'gorilla', 'parrot', 'owl', 'seal', 'wolf', 'redpanda'];

  it('gives every species a fact, a food and toy that exist, and a baby word', () => {
    expect(Object.keys(SPECIES).length).toBe(29);
    for (const id of Object.keys(SPECIES) as SpeciesId[]) {
      const sp = SPECIES[id];
      expect(FACTS[id].length).toBeGreaterThan(10);
      expect(FOODS[sp.food]).toBeTruthy();
      expect(BIOMES[sp.biome]).toBeTruthy();
      if (sp.friend !== 'buddy') expect(ITEMS[sp.friend]).toBeTruthy();
      expect(sp.baby.length).toBeGreaterThan(2);
      expect(sp.young === 'egg' ? sp.hatch > 0 : sp.hatch === 0).toBe(true);
    }
  });

  it('can bring each new animal to three hearts', () => {
    for (const id of NEW) {
      const sp = SPECIES[id];
      const s = newState();
      s.stars = 1e6;
      const hid = placeHabitat(s, 13, 22, sp.biome);
      expect(addAnimal(s, hid, id)).toBe(true);
      addAnimal(s, hid, id);
      setFood(s, hid, sp.food);
      if (sp.friend !== 'buddy') addItem(s, hid, sp.friend);
      expect(hearts(s.habitats[0], s.habitats[0].animals[0])).toBe(3);
    }
  });

  it('prices every unlock differently, in rising order of the ladder', () => {
    const prices = Object.values(SPECIES).map(o => o.unlock).filter(n => n > 0);
    expect(new Set(prices).size).toBe(prices.length);
    expect(SPECIES.panda.unlock).toBe(Math.max(...prices));
  });
});

describe('meet the animal', () => {
  const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) / 2147483647);

  it('makes a question with three different answers, one of them right, for every species', () => {
    for (const id of Object.keys(SPECIES) as SpeciesId[]) {
      const sp = SPECIES[id];
      const kinds = new Set<string>();
      for (let seed = 1; seed < 40; seed++) {
        const q = quizFor(id, seeded(seed * 7919));
        kinds.add(q.kind);
        expect(q.options.length).toBe(3);
        expect(new Set(q.options.map(o => o.label)).size).toBe(3);
        const right = q.options[q.answer].label;
        if (q.kind === 'food') expect(right).toBe(FOOD_WORD[sp.food]);
        else if (q.kind === 'home') expect(right).toBe(HOME_WORD[sp.biome]);
        else expect(right.toLowerCase()).toBe(sp.baby);
      }
      expect(kinds.size).toBe(3); // all three kinds of question come up
    }
  });

  it('puts the right answer in different places', () => {
    const spots = new Set<number>();
    for (let seed = 1; seed < 60; seed++) spots.add(quizFor('lion', seeded(seed * 104729)).answer);
    expect(spots.size).toBe(3);
  });

  it('writes its questions in plain grammar', () => {
    expect(withArticle('owl')).toBe('an owl');
    expect(withArticle('tiger')).toBe('a tiger');
    expect(withArticle('wolf')).toBe('an Arctic wolf');
    expect(withArticle('komodo')).toBe('a Komodo dragon');
    expect(withArticle('redpanda')).toBe('a red panda');
  });

  it('pays for a right answer once, and nothing for a wrong one', () => {
    const s = newState();
    s.stars = SPECIES.tiger.unlock;
    s.seenStars = s.stars;
    expect(unmet(s, 'tiger')).toBe(true);
    const before = s.stars;
    expect(meet(s, 'tiger', true)).toBe(quizPrize('tiger'));
    expect(s.stars).toBe(before + Math.max(T.quizStars, Math.round(SPECIES.tiger.unlock * T.quizShare)));
    expect(unmet(s, 'tiger')).toBe(false);
    expect(meet(s, 'tiger', true)).toBe(0); // only once
    expect(meet(s, 'lion', false)).toBe(0);
    expect(s.met).toEqual(['tiger', 'lion']);
    expect(s.stars).toBe(before + quizPrize('tiger'));
  });

  it('has no card for the free starter animals or for a locked animal', () => {
    const s = newState();
    expect(unmet(s, 'zebra')).toBe(false);
    expect(unmet(s, 'giraffe')).toBe(false);
    expect(meet(s, 'panda', true)).toBe(0); // still locked
    expect(s.met).toEqual([]);
  });

  it('never blocks placing an animal whose card is unanswered', () => {
    const s = newState();
    s.stars = SPECIES.lion.unlock;
    const id = placeHabitat(s, 13, 22, 'grass');
    expect(addAnimal(s, id, 'lion')).toBe(true);
    expect(unmet(s, 'lion')).toBe(true);
  });

  it('counts species already in an older zoo as met', () => {
    const { s } = zebraZoo();
    s.stars = 1e6;
    const id = placeHabitat(s, 9, 22, 'grass');
    addAnimal(s, id, 'lion');
    s.journal.push('monkey');
    const old = JSON.parse(exportSave(s));
    delete old.state.met;
    const loaded = importSave(JSON.stringify(old))!;
    expect(loaded.met.sort()).toEqual(['lion', 'monkey', 'zebra']);
    expect(unmet(loaded, 'lion')).toBe(false);
    expect(unmet(loaded, 'tiger')).toBe(true);
  });
});

describe('families and room', () => {
  it('never grows a family past the crowding limit', () => {
    const s = newState(11);
    s.stars = 1e6; s.seenStars = 1e6; s.goal = 99; s.eventT = 9999;
    const id = placeHabitat(s, 13, 22, 'sand');
    addAnimal(s, id, 'meerkat');
    addAnimal(s, id, 'meerkat');
    setFood(s, id, 'bugs');
    addItem(s, id, 'tunnel');
    const h = s.habitats[0];
    let most = 0;
    for (let i = 0; i < (SPECIES.meerkat.wait * 6 + T.babyGrow) * 10; i++) {
      h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; for (const a of h.animals) a.muddy = false;
      step(s);
      most = Math.max(most, h.animals.length);
      expect(troubles(h).crowded).toBe(false);
    }
    expect(most).toBe(T.crowdAt);
  });
});

describe('the ranger', () => {
  const SPOTS = [[9, 20], [14, 20], [9, 25], [16, 25], [5, 20], [20, 20], [5, 25], [20, 25]];
  /** A zoo of zebra pairs with no paths, so stars only change through releases. */
  function zoo(n: number) {
    const s = newState(6);
    s.stars = 1e6; s.seenStars = 1e6; s.eventT = 9999; s.goal = 99;
    SPOTS.slice(0, n).forEach(([x, y]) => {
      const id = placeHabitat(s, x, y, 'grass');
      addAnimal(s, id, 'zebra');
      addAnimal(s, id, 'zebra');
      setFood(s, id, 'hay');
    });
    return s;
  }
  /** Adds a grown, zoo-born zebra to a habitat. */
  const grownYoung = (s: State, h: State['habitats'][0], extra: object = {}) => {
    const a = { id: s.nextId++, species: 'zebra' as const, status: 'ok' as const, zero: 0, sick: 0, boost: 0, born: s.time - T.wildAfter - 1, name: 'Pip', ...extra };
    h.animals.push(a);
    return a;
  };
  const tend = (s: State, secs: number) => {
    for (let i = 0; i < secs * 10; i++) {
      for (const h of s.habitats) { h.bowl = T.bowlSecs; h.water = T.waterSecs; h.poops = []; h.loveT = 0; for (const a of h.animals) a.muddy = false; }
      step(s);
    }
  };

  it('arrives at the eighth habitat, and cannot be switched on before that', () => {
    const few = zoo(T.rangerAt - 1), many = zoo(T.rangerAt);
    step(few);
    step(many);
    expect(hasRanger(few)).toBe(false);
    expect(setRanger(few, few.habitats[0].id, true)).toBe(false);
    expect(hasRanger(many)).toBe(true);
    expect(many.habitats.every(h => !h.ranger)).toBe(true); // off until the player turns her on
    expect(setRanger(many, many.habitats[0].id, true)).toBe(true);
    expect(many.habitats[0].ranger).toBe(true);
    expect(setRanger(many, many.habitats[0].id, false)).toBe(true);
    expect(many.habitats[0].ranger).toBe(false);
  });

  it('releases grown young from a full habitat where she is on, for half the stars, with a banner', () => {
    const s = zoo(T.rangerAt);
    step(s);
    const [on, off] = s.habitats;
    for (const h of [on, off]) { grownYoung(s, h); grownYoung(s, h, { name: 'Dot' }); }
    setRanger(s, on.id, true);
    const before = s.stars, full = Math.max(T.releaseStars, Math.round(SPECIES.zebra.unlock * T.releaseShare));
    tend(s, 30);
    expect(on.animals.length).toBe(3); // one went; the habitat is no longer full, so she stops
    expect(off.animals.length).toBe(4); // she never touches a habitat where she is off
    expect(s.stars - before).toBe(Math.max(1, Math.round(full * T.rangerShare)));
    expect(s.releaseCount).toBe(1);
    expect(s.released).toEqual(['zebra']);
    expect(s.events).toContain('release');
    expect(on.animals.filter(a => a.born == null).length).toBe(2); // the placed pair stays
  });

  it('shows who went, then clears the banner', () => {
    const s = zoo(T.rangerAt);
    step(s);
    const h = s.habitats[0];
    grownYoung(s, h);
    grownYoung(s, h, { name: 'Dot' });
    setRanger(s, h.id, true);
    let seen: State['farewell'] = null;
    for (let i = 0; i < 300 && !seen; i++) { tend(s, 0.1); seen = s.farewell; }
    expect(seen).toMatchObject({ name: 'Pip', species: 'zebra' }); // the older of the two goes first
    expect(seen!.stars).toBeGreaterThan(0);
    tend(s, T.farewellSecs + 1);
    expect(s.farewell).toBeNull();
  });

  it('never takes a placed animal, a golden one, a baby, or one from a habitat with room', () => {
    const s = zoo(T.rangerAt);
    step(s);
    const [placed, golden, young, roomy] = s.habitats;
    for (const h of s.habitats) setRanger(s, h.id, true);
    addAnimal(s, placed.id, 'zebra');
    addAnimal(s, placed.id, 'zebra'); // four placed animals, all long-time residents
    for (const a of placed.animals) a.since = -T.wildAfter;
    grownYoung(s, golden, { rare: true });
    grownYoung(s, golden, { rare: true });
    grownYoung(s, young, { born: s.time, careT: 9999 });
    grownYoung(s, young, { born: s.time, careT: 9999 });
    grownYoung(s, roomy); // three animals: not full
    expect([placed, golden, young, roomy].map(h => rangerPick(s, h))).toEqual([undefined, undefined, undefined, undefined]);
    tend(s, 40);
    expect([placed, golden, young, roomy].map(h => h.animals.length)).toEqual([4, 4, 4, 3]);
    expect(s.releaseCount).toBe(0);
  });

  it('keeps the switch through a save, and older saves start with it off', () => {
    const s = zoo(T.rangerAt);
    step(s);
    setRanger(s, s.habitats[2].id, true);
    const loaded = importSave(exportSave(s))!;
    expect(loaded.habitats.map(h => h.ranger)).toEqual(s.habitats.map((_, i) => i === 2));
    const old = JSON.parse(exportSave(s));
    for (const h of old.state.habitats) delete h.ranger;
    delete old.state.farewell;
    const migrated = importSave(JSON.stringify(old))!;
    expect(migrated.habitats.every(h => h.ranger === false)).toBe(true);
    expect(migrated.farewell).toBeNull();
  });
});
