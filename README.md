# Xeno Beat • Polar Circuit

A portrait rhythm shooter for desktop and touch screens. The arena always uses a 9:16 frame. Wide windows have space on the sides, and taller phones have space above and below. The simulation, controls and pointer targets use the same arena coordinates on both.

## Play locally

With Node.js 22 installed, run `node preview.js` or `npm start` in the project folder. Open [the local game](http://127.0.0.1:8000). Stop the preview with Ctrl+C. There are no packages to install.

For GitHub Pages, publish `index.html`, `styles.css`, `js/`, `audio/` and `.nojekyll` together. The game uses native ES modules and needs an HTTP server. No build step or external service is required.

## Flight manual

| Action         | Keyboard              | Touch or mouse                     |
| -------------- | --------------------- | ---------------------------------- |
| Steer          | A/D or arrows         | Drag in the lower third            |
| Build a streak | Tap Space on the beat | Tap the four-beat meter            |
| Change weapon  | 1–5                   | Tap the weapon name                |
| Dash           | Shift                 | Dash                               |
| Nova           | E                     | Nova or tap the upper arena to aim |
| Pause          | Esc                   | Pause button                       |
| Change music   | Esc, then Music       | Music note                         |

Guns fire automatically. Every fourth beat adds angled bolts. Tap within 95 ms of the beat for bonus points and an extra Pulse shot. Every four consecutive perfect taps increases the score multiplier, up to 5×. Taking damage, skipping a beat or missing the timing breaks the streak. On-beat dashes recharge twice as fast and on-beat novas deal extra damage.

- **Pulse** fires straight and rewards timed taps.
- **Rail** pierces cover and enemies every other beat.
- **Scatter** spreads lighter shots across the formation.
- **Arc** chains to two nearby targets.
- **Frost** slows the formation and delays the target's next shot.

## Continuous flight

The music keeps playing as the next formation enters. Three capsules fall toward the ship. Steer into a lane to equip a refit for the rest of the run. If you miss, the closest one applies automatically. In Autopilot you control steering during the selection.

Catch gold crystals for points. Colored drops grant Overdrive, Shield, Repair, Multishot, Lightning, Freeze, Star immunity or a Mystery reward. Kills, grazes and timed taps charge **FEVER**. When full, it automatically applies rapid fire and double points for 16 beats. Missing taps gradually drains unspent charge.

Red marks on the beat meter predict enemy volleys. Every fourth consecutive perfect tap deflects nearby enemy shots. Adjust **Beat delay** in Settings if the sound and the meter feel out of sync. Increase the delay when audio reaches your ears after the light. During silence or missing beat data enemies fall back to timed attacks.

Serpent convoys arrive on Arcade waves 3 and 8. They turn at the edges and drop one row. Shooting a middle segment splits the convoy into two independently moving groups. Gold rings mark the leaders. Watch for red diving reindeer, vanishing purple elves, orange chain-reacting gifts, pickup thieves and gold aces. Destroy the cyan generator before attacking protected enemies. Break both green nodes to expose Santa Prime every fifth wave.

## Game modes and records

| Mode      | Rules                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| Arcade    | Ten waves with bosses on waves 5 and 10                                                                                 |
| Daily     | Ten waves seeded by UTC date, using Comet and Polar Circuit                                                             |
| Song Run  | Ten waves generated from the selected track. Choose Music, load an MP3 with at least eight detected beats, then launch. |
| Endless   | Three lives, escalating enemy speed and health beyond wave ten                                                          |
| Survival  | One life, unlimited waves                                                                                               |
| Autopilot | Assisted steering and no career rewards                                                                                 |

Song Run divides the beat intervals across the entire recording into ten sections. Each section influences movement speed, attack accents and the formation pattern. Bosses and convoys have their own shapes. Waves advance on kills. The selected track loops until the run ends.

The local leaderboard shows the top ten manual results plus daily and song records. Song Run remembers the track name and best score in this browser. The audio itself stays on your device. The hangar unlocks Bastion after 4 cleared waves, Wisp after 10 and Gemini after 20. Hull colors unlock after 3, 10 and 25 waves. Settings, achievements and progress use local storage when available.

## Sound and graphics

The bundled MP3 streams through an HTML audio element. The beat grid spans its duration at 155 BPM with a 114 ms offset measured from bass attacks. To replace the track, update the asset and calibrate `BPM` and `OFFSET` in `js/rhythm.js`.

Load one or more local MP3s from Music. Tracks play locally. The browser decodes custom tracks for analysis, so long files can temporarily use considerable memory. A worker finds beats and the game retains the timestamps for the current playlist. No tracks are uploaded. During loading, stalls or missing beat data, automatic fire continues. Hold Space to speed it up.

Auto lighting adjusts between Balanced and Fast. Ultra computes indirect lighting every frame. WebGPU adds optional half-resolution bloom over the Canvas2D scene. Choose Fast and Canvas2D to minimize rendering work. Settings also include reduced motion, high contrast and mirrored controls.

## Development

Run `node --test` or `npm test` with Node.js 22. Tests cover clock recovery, full-song playback timing, weapon behavior, boss phases, refits, achievements and seeded Autopilot runs.

- `js/game.js`, `js/fleet.js`, `js/convoy.js`, `js/loot.js` and `js/combat.js` run the simulation at 120 Hz.
- `js/rhythm.js`, `js/audio.js` and `js/beat-worker.js` handle timing and playback.
- `js/renderer.js`, `js/space.js` and `js/bloom.js` draw the arena.
- `js/routes.js` generates daily and music-based encounters.
- `js/main.js`, `js/ui.js` and `js/progress.js` handle controls, menus and saved data.
