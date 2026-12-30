// One short fact per species, shown on its journal sticker.
// A person should check every line here before the game ships.

import type { SpeciesId } from './data';

export const FACTS: Record<SpeciesId, string> = {
  zebra: 'Every zebra has its own stripe pattern, like a fingerprint.',
  giraffe: 'A giraffe\'s tongue is about half a meter long.',
  lion: 'A lion\'s roar can be heard from 8 kilometers away.',
  meerkat: 'Meerkats take turns standing guard while the others eat.',
  camel: 'A camel\'s hump stores fat, not water.',
  penguin: 'Penguins cannot fly, but they are fast swimmers.',
  polarbear: 'Under its white fur, a polar bear has black skin.',
  otter: 'Otters can close their ears and nose to keep water out.',
};
