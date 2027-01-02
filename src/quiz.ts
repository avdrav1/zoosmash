// The question on a "Meet the animal" card. Every question is made from the
// species table, so the right answer is always what the game itself uses:
// learning it teaches how to care for the animal.

import { SPECIES, FOODS, BIOMES } from './data';
import type { SpeciesId, FoodId, Biome } from './data';

export interface Quiz {
  kind: 'food' | 'home' | 'baby';
  text: string;
  options: { label: string; icon?: string }[];
  answer: number; // index into options
}

export const FOOD_WORD: Record<FoodId, string> = {
  hay: 'Hay', leaves: 'Leaves', meat: 'Meat', bugs: 'Bugs', fish: 'Fish', fruit: 'Fruit', shrimp: 'Shrimp', bamboo: 'Bamboo', egg: 'Eggs',
};
export const HOME_WORD: Record<Biome, string> = { grass: 'Grass', sand: 'Sand', ice: 'Ice', water: 'Water' };

/** "a tiger", "an owl". Names that start with a capital keep it. */
export function withArticle(id: SpeciesId): string {
  const name = SPECIES[id].name;
  const word = /^(Komodo|Arctic)/.test(name) ? name : name.toLowerCase();
  return (/^[aeiou]/i.test(word) ? 'an ' : 'a ') + word;
}

/** The species' name as it reads inside a sentence. */
export const inSentence = (id: SpeciesId): string => withArticle(id).replace(/^an? /, '');

/**
 * One question about a species, with three answers in a shuffled order.
 * `rand` returns a number in [0, 1); pass a seeded one for a repeatable quiz.
 */
export function quizFor(id: SpeciesId, rand: () => number = Math.random): Quiz {
  const sp = SPECIES[id];
  const kind = (['food', 'home', 'baby'] as const)[Math.floor(rand() * 3)];
  const shuffle = <T>(list: T[]): T[] => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  /** The right answer plus two wrong ones, shuffled. */
  const three = <T>(right: T, all: T[]): T[] => shuffle([right, ...shuffle(all.filter(x => x !== right)).slice(0, 2)]);

  if (kind === 'food') {
    const picks = three(sp.food, Object.keys(FOODS) as FoodId[]);
    return {
      kind, text: `What does ${withArticle(id)} eat?`, answer: picks.indexOf(sp.food),
      options: picks.map(f => ({ label: FOOD_WORD[f], icon: FOODS[f].icon })),
    };
  }
  if (kind === 'home') {
    const picks = three(sp.biome, Object.keys(BIOMES) as Biome[]);
    return {
      kind, text: `What kind of home does ${withArticle(id)} need?`, answer: picks.indexOf(sp.biome),
      options: picks.map(b => ({ label: HOME_WORD[b], icon: 'hab:' + b })),
    };
  }
  const words = [...new Set(Object.values(SPECIES).map(o => o.baby))];
  const picks = three(sp.baby, words);
  return {
    kind, text: `What is a baby ${inSentence(id)} called?`, answer: picks.indexOf(sp.baby),
    options: picks.map(w => ({ label: w[0].toUpperCase() + w.slice(1) })),
  };
}
