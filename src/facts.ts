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
  monkey: 'Many monkeys use their tails to help them balance.',
  elephant: 'An elephant\'s trunk has no bones, only muscles.',
  flamingo: 'Flamingos turn pink from the food they eat.',
  crocodile: 'Crocodiles cannot stick out their tongues.',
  panda: 'A giant panda spends most of its day eating bamboo.',
  tortoise: 'A tortoise can pull its head and legs inside its shell.',
  chameleon: 'A chameleon can move each eye on its own.',
  snake: 'Snakes smell with their tongues.',
  komodo: 'The Komodo dragon is the largest lizard in the world.',
};
