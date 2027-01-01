import { describe, it, expect } from 'vitest';
import { T, GATE, GOALS } from '../src/data';
import {
  newState, step, placeHabitat, moveHabitat, setPath, placeStand, addAnimal, setFood, refill,
  addItem, scoop, callVet, smashAt, placeDecor, boosted, renameHabitat, hearts, baseHearts, exportSave, importSave, reachableHabitats,
  goalProgress, skipGoal, canPlaceHabitat, bounds, isBaby, catchMonkey, nextUnlock,
} from '../src/sim';
import { SPECIES, SHOPS, BIOMES, PLOTS, FOODS, ITEMS } from '../src/data';
import type { SpeciesId } from '../src/data';
import type { State } from '../src/sim';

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

  it('keeps one species per habitat and caps it at four', () => {
    const { s, id } = zebraZoo();
    expect(addAnimal(s, id, 'giraffe')).toBe(false);
    addAnimal(s, id, 'zebra');
    addAnimal(s, id, 'zebra');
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

describe('babies and the journal', () => {
  it('adds a sticker the first time a species reaches three hearts', () => {
    const { s } = zebraZoo(false);
    step(s);
    expect(s.journal).toEqual(['zebra']);
    run(s, 5);
    expect(s.journal.length).toBe(1);
  });

  it('brings a baby after two animals hold three hearts long enough', () => {
    const { s, id, h } = zebraZoo(false);
    for (let i = 0; i < T.babyAfter / 10 + 1; i++) {
      run(s, 10);
      refill(s, id);
      h.poops = [];
    }
    expect(h.animals.length).toBe(3);
    expect(isBaby(s, h.animals[2])).toBe(true);
    run(s, T.babyGrow + 1);
    expect(isBaby(s, h.animals[2])).toBe(false);
  });

  it('has no baby when hearts drop or the habitat is full', () => {
    const a = zebraZoo(false);
    run(a.s, T.babyAfter + 30); // the bowl empties partway through
    expect(a.h.animals.length).toBe(2);

    const b = zebraZoo(false);
    addAnimal(b.s, b.id, 'zebra');
    addAnimal(b.s, b.id, 'zebra');
    for (let i = 0; i < 30; i++) {
      run(b.s, 10);
      refill(b.s, b.id);
      b.h.poops = [];
    }
    expect(b.h.animals.length).toBe(4);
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

  it('sends visitors to a stand in the rain and rewards shelter', () => {
    const { s } = zebraZoo();
    placeStand(s, GATE.x + 1, 27);
    run(s, 8);
    const wows = s.wows;
    s.event = { kind: 'rain', left: 30, total: 30, x: 0, y: 0, tx: 0, ty: 0 };
    for (const v of s.visitors) v.wait = 0;
    run(s, 12);
    expect(s.visitors.some(v => v.drank) || s.wows > wows).toBe(true);
    run(s, 25);
    expect(s.event).toBeNull();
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
    for (const k of ['journal', 'event', 'eventT', 'events', 'seenStars', 'muted', 'decor', 'staff']) delete old.state[k];
    old.state.keeper = { x: 14, y: 29, habId: 0, px: 0, py: 0, wait: 0 };
    for (const h of old.state.habitats) for (const k of ['loveT', 'hits', 'hitT', 'name']) delete h[k];
    old.state.stands = [{ id: 900, x: 10, y: 28 }];
    for (const p of old.state.visitors) for (const k of ['stops', 'fresh', 'wows']) delete p[k];
    const loaded = importSave(JSON.stringify(old))!;
    expect(loaded.habitats.length).toBe(1);
    expect(loaded.habitats[0].loveT).toBe(0);
    expect(loaded.journal).toEqual([]);
    expect(loaded.decor).toEqual([]);
    expect(loaded.staff).toEqual([{ role: 'scoop', x: 14, y: 29, habId: 0, px: 0, py: 0, wait: 0 }]);
    expect('keeper' in loaded).toBe(false);
    expect(loaded.habitats[0].hits).toBe(0);
    expect(loaded.habitats[0].name).toBe('');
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
    expect(count(s, 'feed')).toBe(1);
    expect(zooCount(5)).toBe(0);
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

  it('shelters visitors from rain at a store but not at a ride', () => {
    const ride = quiet(), store = quiet();
    placeStand(ride.s, GATE.x + 1, 27, 'playground');
    placeStand(store.s, GATE.x + 1, 27, 'icecream');
    for (const z of [ride, store]) {
      run(z.s, 8);
      z.s.event = { kind: 'rain', left: 30, total: 30, x: 0, y: 0, tx: 0, ty: 0 };
      for (const p of z.s.visitors) p.wait = 0;
      run(z.s, 12);
    }
    expect(store.s.visitors.some(p => p.drank)).toBe(true);
    expect(ride.s.visitors.every(p => !p.drank)).toBe(true);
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
