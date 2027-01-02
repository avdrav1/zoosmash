# Zoosmash

A zoo-building game for ages 7 to 12. Runs in a browser on old Chromebooks and iPads.
This build covers milestones 1 to 8 of the build prompt, except offline support.

## Run

    npm install
    npm run dev        # play at the address Vite prints
    npm test           # rule tests (Vitest)
    npm run build      # type-check, bundle, and write dist/zoosmash.html

`dist/zoosmash.html` is the whole game in one file with no network requests.

## Where things live

- `src/data.ts`: every tuning number, the species, foods, toys, plots, and goal cards.
- `src/facts.ts`: one journal fact per species. A person should check these before release.
- `src/quiz.ts`: makes the question on a "Meet the animal" card from the species table.
- `src/sim.ts`: game state and rules. Never touches the canvas. Advances in 100 ms steps.
- `src/art.ts`: the drawn art. Each sprite is painted in code inside a 100 x 100 box; there are no image files.
- `src/view.ts`: layout and drawing. `sprite()` is the one place art is drawn, and falls back to emoji for any icon without art.
- `src/audio.ts`: synthesized sound effects. No audio files.
- `src/main.ts`: game loop, touch input, saving, sound triggers, and the first-minute guide.
- `tests/sim.test.ts`: tests for the rules.

## What is in the game

- Four biomes (grass, sand, ice, water) and twenty-nine species, unlocked by lifetime stars. Five are reptiles: tortoise, chameleon, snake, Komodo dragon, and crocodile. The newest twelve are the koala, kangaroo, parrot, owl, hippo, rhino, seal, sloth, Arctic wolf, tiger, gorilla, and red panda.
- Meet the animal. The first time a newly unlocked animal is picked from the tray, a card shows its fact and one question with three answers: what it eats, what kind of home it needs, or what its baby is called. The questions are made from the species table in `src/quiz.ts`, so the right answer is always what the game itself uses. A right answer earns 3 percent of the animal's price in stars; a wrong one shows the right answer and costs nothing. The card never blocks the animal, and the two free starter animals have none.
- The smash tool: a wrecking ball that knocks down paths, stands, and decorations in one hit and a habitat in three.
- Habitat names: tap a habitat, tap its name tag, then type a name (up to 14 letters) or roll the dice for a random one. The name shows on a sign on the fence.
- Zookeepers arrive as the zoo grows and stay for good. A poop scooper comes for every three habitats (up to nine), a feeder for every five (up to six), and a groomer for every four (up to seven). Feeders top up water troughs and food bowls, but only a bowl whose food the player has already chosen. Groomers wash muddy animals; their washes earn no stars.
- The ranger. One arrives for every eight habitats (up to three). She is off for every habitat until the player switches her on: tap a habitat, then tap the ranger button beside its name (green with a tick means on; a small dove on the fence marks the habitat). Where she is on and the family is full (four animals), she releases the oldest grown animal that was born in the zoo and has lived there five minutes, for half the usual stars, and a banner says who went. She never takes an animal the player placed, a golden animal, or a baby. Once one leaves there is room again, so the family has more young.
- Zoom: pinch with two fingers, scroll with a mouse or trackpad, or use the plus and minus buttons. Zoom keeps the spot under the fingers in place. It goes out until the whole zoo fits and in to 1.75 times normal, and zooms out to show new land when a plot unlocks.
- Phone layouts. Upright, the build bar wraps onto two rows of large buttons and the small buttons get their own row. On its side, the small buttons sit beside the star count and the habitat panel shares a row with its name tag. The journal shows as many readable cards as fit and pages through the rest.
- Animal names. Every animal gets a name when it arrives or is born, with no repeats inside a habitat. Tap a habitat to see name tags on its animals, then tap a tag to rename that animal. Animals in older saves are given names on load.
- Six decorations. One within two tiles of a habitat adds a star to each of its wows.
- The star card shows what unlocks next, with a bar that fills as stars come in.
- Three needs per animal, hearts, food bowls, poop, sickness, death, and the Vet.
- More care. Each of these costs a heart until it is put right:
  - Water: every habitat has a trough above the food bowl. It runs dry after four minutes; tap it to fill it.
  - Mud: about every three minutes one grown animal in a habitat gets muddy and loses a heart of its own. Tap it three times, or rub it with a finger, to wash it for a star. Babies stay clean.
  - Crowding: more than four hatched animals in a habitat costs every one of them a heart, and stops the family growing. Release an animal to fix it.
  - Heat: see weather gear below.
- Weather gear, in the toy tray, one of each per habitat. A rain cover (120 stars) keeps animals from getting muddy in the rain. A sprinkler (600 stars) keeps them cool in a heat wave. These two prices are set by hand.
- Paths, and visitors with wow / thirsty / lost bubbles.
- Four stores (drinks, ice cream, popcorn, gift shop) and four activities (playground, face painting, carousel, bouncy castle). Between habitats a visitor stops at up to two of them, never the same kind twice, and each stop earns a star. Only a drink quenches thirst.
- The zoo grows in four steps as lifetime stars pass the prices in `PLOTS`.
- Families. Two grown animals that both hold three hearts fill a family meter; when it is full, young arrive, if the habitat has room. A family stops at four animals, the crowding limit, so it never crowds its own habitat; release one to make room for more young.
  - Each species has its own wait and litter size: meerkats have two or three quickly, an elephant has one after five minutes.
  - Birds and reptiles lay eggs in a nest, which hatch later and only warm while the habitat has two hearts. Mammals have live young.
  - A baby gets a name, shown on a "New foal: Biscuit" banner that teaches the word for that species' young. Tap the banner to rename it.
  - Babies ask for care with a bottle bubble. Tapping the habitat answers it for 2 stars. At most two ask at once across the zoo, and ignoring them costs nothing.
  - Visitors say "aww" at a habitat with a baby, worth one more star.
  - One baby in twenty is golden.
  - Release. Tap a habitat, tap an animal, then tap the dove twice to send any healthy grown animal to the wild, down to the last one. It earns stars only if the animal has lived in the zoo for five minutes (three times as many for a golden one), so placing an animal and releasing it at once earns nothing. The habitat panel also shows a quick release button when an animal is ready and two would stay behind; it sends off the longest resident.
  - The journal tracks three more marks per species: first baby, first release, first golden baby.
- Journal: a sticker and a fact the first time each species reaches three hearts.
- Events: an escaped monkey to tap, a rainy day, a school trip, and a heat wave. In a heat wave (30 seconds) a habitat with no sprinkler loses a heart and its trough empties four times faster. A heat wave pauses a family meter but does not reset it.
- Sound effects with a mute button.
- Twenty-eight goal cards, the pointing-hand guide, and saving to localStorage (version 1 and 2 saves migrate).
- The zoos menu (the disk button). Three save slots, each with its own zoo:
  - Play another zoo, or start a new one in an empty slot. The zoo being played is saved first.
  - Start over: two taps within three seconds, on any slot.
  - Save now: saves at once and says so. The game also saves by itself after every change.
  - Save to a file and Load from a file carry a zoo to another device. A loaded zoo goes into the first empty slot, so it never replaces one.
  - Slot 1 uses the storage key every earlier save used (`zoosmash.save`), so an older zoo turns up as Zoo 1.

## Pacing

Every unlock price was fitted with a simulated player, so that something new opens about once a minute and the last unlock (the panda, 13,100 stars) arrives at about 40 minutes.

    npx vite-node scripts/pacing.ts           # report for three kinds of player
    npx vite-node scripts/pacing.ts tune 40   # refit the prices for a 40-minute run

Run the report after any change to how stars are earned or to what can be unlocked, and refit if the numbers drift. What keeps the curve steady:

- A wow is worth 2 stars, or 3 with a decoration nearby. One visitor can be wowed by at most three habitats, plus one more after a drink.
- A treat or activity stop is worth 1 star, up to two stops per visitor.
- Visitors arrive faster as total hearts rise, down to one every 2.5 seconds.
- Catching the monkey pays 10 stars or 3% of the player's stars, whichever is more. Goal cards for an animal pay 8% of its price.
- Foods, toys, and biomes have no price of their own. Each opens with the first animal that needs it.

The simulation measures how long the content lasts, not whether it is fun. Its players never hesitate, so real children will be slower.

## Choices made while building

- The build bar groups habitats, decorations, animals, food, and toys into trays, because the tools do not fit one row.
- The drink stand is unlocked from the start.
- A visitor picks the next store or activity at random, so one across the zoo gets used as much as one by the gate.
- A visitor who drinks at a stand can be wowed a second time by each habitat.
- Rain washes the zoo out. Every visitor hurries to the gate, and no new ones arrive until it stops, 15 seconds later. Grown animals in a habitat with no rain cover get muddy. Keepers and babies carry on.
- Catching the monkey earns 2 stars. If it is not caught, it leaves with no penalty.
- A habitat holds at most two toys; a third replaces the oldest.
- Babies stay small for 5 minutes. Eggs and babies cannot get sick.
- Any two happy grown animals can have young; the game does not model male and female.
- The Vet treats every sick or dead animal in the habitat she is sent to.
- The smash tool replaced the remove tool. Animals in a smashed habitat are sent home unharmed. Cracks mend after 4 seconds, and dragging smashes paths only, so a slip cannot level a habitat.
- New goal cards are added at the end of the list, because saves store the card's position.
- The new-zoo button is inside the journal and needs a second tap.
- The zoo pauses while the journal is open.
- Naming is the one place the game accepts typing, and it is optional: the dice names a habitat with one tap. Names stay on the device.

## Not built

- Offline support (a service worker). The single-file build already needs no network after it loads.

## Not verified

- Real phones. The phone layouts were checked in a headless browser at 390 x 844, 844 x 390, and 360 x 640, not on a device.
- Frame rate on a real 2017 Chromebook or 2018 iPad. A headless desktop browser holds 60 frames per second with a full zoo.
- How the sound effects sound. They were written but not listened to.
