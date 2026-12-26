# embermere-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Submarinez2525/embermere-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Submarinez2525/embermere-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Embermere Vale** is a complete 3D open-world RPG that runs offline in any
desktop or phone browser. The five beacons of the vale have gone dark and the
Ash Warden stirs in the desert ruins. Cross Sunmeadow, Pinewhisper Wood,
Mirror Lake, Frostcrown Peak, the Ashen Dunes and Lantern Marsh — on foot or
on Biscuit the mare — relight every beacon, help the valefolk, and bring back
the dawn.

## What's in the vale

- **A world that can be crossed**: 520 m of terrain in seven regions joined by
  roads, with a village, windmill, lake dock and boat, stone bridge, frost
  camp, marsh lanterns, pyramids, obelisks and a ruined court.
- **A main quest with a route**: nine stages from Elder Maren's warning to the
  Ash Warden boss fight, tracked on the HUD, compass, minimap and a big world
  map with a golden route line and beacon fast-travel.
- **People**: 10 named valefolk with branching dialog, 8 side quests, two
  shops, and rewards that change how you play (earn the vale bow from Sella).
- **Systems that reward exploring**: sword and bow combat (slimes, wolves,
  skeletons, frost golems, a boss), horse riding, a fishing timing game,
  campfire resting/cooking/brewing, gatherables and a locked treasure chest,
  inventory, XP and levels, 14 honours, a quest journal.
- **A living vale (v1.5)**: a maypole dance with musicians on the village
  green, a market crowd, a dog trotting the road, laundry lines, laden carts
  and sunflowers by the gate; sailboats, lily pads and reeds on Mirror Lake;
  a glowing mushroom fairy ring in Pinewhisper; a snowman and prayer flags at
  the Frostcrown camp; cacti, a half-buried ribcage and lit braziers in the
  Ashen Dunes; stilt lanterns and a plank walk in Lantern Marsh; wheat fields,
  a scarecrow and beehives in Sunmeadow — all animated, all distance-culled.
- **Final dawn (v1.6)**: ten more named valefolk with spectacles, speech and
  job props (Tamsin the Baker, Old Fenwick, Zahra of the Dunes…), a readable
  valefolk request board at the gate, festival string-lights over the road,
  golden sky-beams over all five beacons, and one bigger landmark per region
  — elder pine, mirror lighthouse with a sweeping beam, frost ice arch, marsh
  lantern tree, giant sunflower — plus a brazier ring, war banners and falling
  ash in the Ash Warden's court.
- **A living sky**: day/night cycle with sun, moon and stars, drifting clouds,
  rain, storms, mist and mountain snow, birds and fireflies.
- **It remembers you**: autosave/continue in the browser, settings for volume,
  camera and quality, keyboard + mouse and full touch controls.
- Sound effects only, synthesised live — no music, no network requests, no
  accounts. Three.js is vendored under `game/vendor/`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a browser. Controls: WASD move, drag
mouse to look, E talk/gather/light, click or J sword, K bow, F mount horse,
Shift sprint, Space jump, M map, I inventory, L journal, Esc menu. On a
phone: left stick, drag to look, on-screen buttons.

Hand in / rebuild the dossier (Node 22+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot states used for `screenshots/`: `?shot=cover|map|combat|dawn`.

Source layout: `game/src/data.js` (story data), `world.js` (terrain, roads,
landmarks), `entities.js` (people, horse, monsters, particles), `ui.js`
(HUD, compass, maps), `audio.js` (synthesised SFX), `main.js` (game logic),
`gemini.js` (living-world layer: villagers, wildlife, landmarks),
`gemini2.js` (festival layer: village gate, bunting, bird flock, balloon),
`v15.js` (living-vale layer: maypole dance, market crowd, region props).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
