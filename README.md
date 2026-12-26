# Emberfall Vale — light the lantern roads: 6 regions, 5 towns, 12 landmarks, 8 quests

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/aixinnongnong/emberfall-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/aixinnongnong/emberfall-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

The river took the capital, the beacons went dark, and the lantern roads that
once stitched the vale together fell silent. You are the new lantern-keeper:
cross one continuous 4800×3600 open world on foot or on horseback, relight the
beacons, and carry the flame home to the World Lantern.

Emberfall Vale is a complete top-down open-world game in plain static files —
no build step, no libraries, no network.

## The world

- **6 named regions** with their own terrain and palettes: Emberfields,
  Pinewatch, Highmere Peaks, Old Capital Ruins, Drowned Coast, Saltmarsh —
  with a region banner as you cross each border.
- **5 towns** (Lanternford, Pinehold, Tidehaven, Highmere Post, Saltgate)
  with houses, market stalls, wells, fences and lantern posts, joined by a
  road network with bridges over the river.
- **12 named landmarks**: Gullspire Lighthouse, the Windmill of Three Sails,
  Watchtower of Pinewatch, Standing Stones of Dawn, Veilfall Waterfall, the
  Sunken Cathedral, Broken Aqueduct, Salt Pans of Mirra, Drowned Bell Tower,
  Old Sawmill, Highmere Shrine and Emberfall Crater — each drawn distinctly,
  labelled in-world and on the map, with discovery toasts.
- **An 8-quest main chain** around the whole vale: deliver lantern oil,
  relight two beacons, find the lost shepherd, gather moonherbs in the
  Saltmarsh, escort the archivist out of the drowned capital, and light the
  World Lantern. Objective beacon, dashed route line, quest tracker with
  distance, and a quest log (Q).
- **24 named NPCs** who wander their towns and landmarks and talk (E), a
  mountable horse (E) with a gallop and dust trail, swimming in the river
  and lake, sprinting with stamina, bramble hazards, healing wells.
- **Day/night cycle** with lantern glow after dark, rain over the Saltmarsh
  and the night coast, **40 ember shards** to collect, a live minimap with
  route line, and a full map screen (M) showing regions, roads, towns,
  landmarks and your objective.
- Title, pause and win screens; WebAudio bleeps (N to mute).

## Play

```sh
node serve.ts
```

Then open http://localhost:8080. Or serve `game/` with any static server.

| Input | Action |
| --- | --- |
| WASD / arrows | Walk |
| Shift | Sprint (or gallop, mounted) |
| E | Talk · mount/dismount · light beacons · quest actions |
| Mouse click | Walk to a point |
| M / Tab | Full map |
| Q | Quest log |
| P / Esc | Pause |
| N | Mute |

## Structure

One job per file under `game/src/`:

- `config.js` — world constants, speeds, palette, math helpers
- `rng.js` — seeded deterministic random
- `world-data.js` — regions, towns, landmarks, roads, river, quests, NPCs
- `terrain.js` — procedural world building: decor, houses, colliders, shards
- `render-world.js` — terrain, roads, water, towns, landmarks, beacons
- `render-actors.js` — player, horse, NPCs, particles, night and rain
- `player.js` — movement, sprint/stamina, swimming, mounting, hazards
- `npc.js` — NPC wandering, following, dialogue
- `quests.js` — the 8-quest chain state machine
- `ui.js` — HUD, minimap, map screen, title/pause/win
- `audio.js` — guarded WebAudio bleeps
- `input.js` — keyboard and mouse
- `main.js` — game state, loop, camera, screenshot staging, probe hook

`main.ts` hands the game in (copies `game/` and `screenshots/`, writes
`dossier.json` via the vendored make.fun library). Screenshots are staged
deterministically with `?shot=cover|town|map|night&seed=7` (see `shots.json`).

## License

MIT — see `LICENSE`.
