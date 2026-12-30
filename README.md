# Zoosmash

A zoo-building game for ages 7 to 12. Runs in a browser on old Chromebooks and iPads.
This is v0: milestones 1 to 5 of the build prompt (the first playable version).

## Run

    npm install
    npm run dev        # play at the address Vite prints
    npm test           # rule tests (Vitest)
    npm run build      # type-check, bundle, and write dist/zoosmash.html

`dist/zoosmash.html` is the whole game in one file with no network requests.

## Where things live

- `src/data.ts`: every tuning number, the species, foods, items, and goal cards.
- `src/sim.ts`: game state and rules. Never touches the canvas. Advances in 100 ms steps.
- `src/art.ts`: the drawn art. Each sprite is painted in code inside a 100 x 100 box; there are no image files.
- `src/view.ts`: layout and drawing. `sprite()` is the one place art is drawn, and falls back to emoji for any icon without art.
- `src/main.ts`: game loop, touch input, saving, and the first-minute guide.
- `tests/sim.test.ts`: tests for hearts, food, poop, sickness, the Vet, visitors, stars, unlocks, goals, and saving.

## In v0

Grass habitats, zebra, giraffe, lion (unlocks at 5 stars), food bowls, poop, sickness,
death, the Vet, paths, visitors with wow / thirsty / lost bubbles, one drink stand,
five goal cards, the pointing-hand guide, and saving to localStorage.

## Not yet built (milestones 6 to 8)

Journal and stickers, babies, sand / ice / water biomes and their five species,
plot unlocks, events, sound, and offline support.

## Choices made while building

- The drink stand is unlocked from the start.
- A visitor who drinks at a stand can be wowed a second time by each habitat. This gives stands a purpose.
- The Vet heals or revives every sick or dead animal in the habitat she is sent to, one after another.
- The remove tool takes one animal out of a habitat per tap, then removes the empty habitat.
- A new-zoo button sits under the star count until the journal exists. It needs a second tap.
- Meat and the climbing rock appear on the build bar when the lion unlocks.

## Not verified

Frame rate on a real 2017 Chromebook or 2018 iPad. A headless desktop browser holds 60 frames per second.
