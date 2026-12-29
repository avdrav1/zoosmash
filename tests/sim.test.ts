import { describe, it, expect } from 'vitest';
import { T, GATE, GOALS } from '../src/data';
import {
  newState, step, placeHabitat, moveHabitat, setPath, placeStand, addAnimal, setFood, refill,
  addItem, scoop, callVet, removeAt, hearts, baseHearts, exportSave, importSave, reachableHabitats,
  goalProgress, skipGoal, canPlaceHabitat,
} from '../src/sim';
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
    expect(removeAt(s, GATE.x, 27)).toBe(true); // path
    expect(removeAt(s, 9, 20)).toBe(true); // one zebra
    expect(s.habitats[0].animals.length).toBe(1);
    removeAt(s, 9, 20);
    removeAt(s, 9, 20);
    expect(s.habitats.length).toBe(0);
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
    const id = placeHabitat(s, 13, 22, 'sand'); // wrong biome, no food, no friend
    s.stars = 99;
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
  it('locks the lion until five lifetime stars', () => {
    const s = newState();
    const id = placeHabitat(s, 13, 22, 'grass');
    expect(addAnimal(s, id, 'lion')).toBe(false);
    expect(setFood(s, id, 'meat')).toBe(false);
    s.stars = 5;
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
    for (let i = 0; i < 40 && s.stars < 5; i++) {
      run(s, 10);
      refill(s, id);
      s.habitats[0].poops = [];
    }
    expect(s.stars).toBeGreaterThanOrEqual(5);
    const lions = placeHabitat(s, 9, 20, 'grass');
    expect(addAnimal(s, lions, 'lion')).toBe(true);
  });
});

describe('saving', () => {
  it('round-trips a zoo through a save string', () => {
    const { s } = zebraZoo();
    run(s, 30);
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
