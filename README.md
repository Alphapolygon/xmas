# Xeno Beat • Polar Circuit

A vertically scrolling 2D rhythm shooter for desktop and touch screens. The arena always uses a 9:16 frame. Wide windows have space on the sides, and taller phones have space above and below. The simulation, controls and pointer targets use the same arena coordinates on both.

## Play locally

With Node.js 22 installed, run `node preview.js` or `npm start` in the project folder. Open [the local game](http://127.0.0.1:8000). Stop the preview with Ctrl+C. There are no packages to install.

For GitHub Pages, publish `index.html`, `styles.css`, `js/`, `audio/` and `.nojekyll` together. The game uses native ES modules and needs an HTTP server. No build step or external service is required.

## Flight manual

| Action         | Keyboard              | Touch or mouse                     |
| -------------- | --------------------- | ---------------------------------- |
| Steer          | WASD or arrows        | Drag anywhere in the arena         |
| Build a streak | Tap Space on the beat | Tap the four-beat meter            |
| Change weapon  | 1–5 and 6 for loot    | Tap the weapon name                |
| Dash           | Shift                 | Dash                               |
| Job special    | Q                     | Aegis, Lance or Carol              |
| Nova           | E                     | Nova or tap the upper arena to aim |
| Pause          | Esc                   | Pause button                       |
| Change music   | Esc, then Music       | Music note                         |

Fly in any direction and use Shift or Dash to jump along your last heading. Dragging moves the ship relative to your finger. Release a tap in the upper arena to aim Nova. Avoid contact with enemy hulls. When fighters sweep behind you, a tail gun covers your rear on firing beats.

Guns fire automatically. Standard guns add angled bolts every fourth beat. Tap within 95 ms of the beat for bonus points and an extra Pulse shot. Every four consecutive perfect taps increases the score multiplier, up to 5×. Taking damage, skipping a beat or missing the timing breaks the streak. On-beat dashes recharge twice as fast and on-beat novas deal extra damage.

- **Pulse** fires straight and rewards timed taps.
- **Rail** pierces enemies every other beat.
- **Scatter** spreads lighter shots across the formation.
- **Arc** chains to two nearby targets.
- **Frost** slows the formation and delays the target's next shot.

## Winter route

Each ten-wave circuit starts over the village. Waves 2–3 cross the frozen railway, with another train route on wave 8. Waves 6–7 fly through the toy factory, where spinning gears power presses that wrap toy engines on moving belts. Waves 9–10 approach Santa's fortress through the illuminated gates and sweeping searchlights. Bosses keep rotating independently of the scenery.

On waves 6–7, a winding-key robot springs from each active wrapping press. It fires two parallel shots and dives through the arena. Destroy it for 250 points and 10 XP, or dodge it and continue. A maximum of two robots can be airborne at once.

Each fortress gate has a pair of brass tower cannons. They take turns targeting you. Three damage destroys one, cancels its pending shot and switches off its searchlight for that pass. Each awards 400 points and 15 XP. Robots and tower guns never delay wave completion.

## Pilot progression

Open **Pilot log** to select a job for the next run. Guardian is the default. All jobs share a saved pilot level, starting at level 1. The first bonus unlocks at 80 XP. Level 10 is the cap at 1,440 XP.

| Job      | Bonus for each level above 1       |
| -------- | ---------------------------------- |
| Guardian | +4 maximum shield                  |
| Ranger   | +3% base damage                    |
| Bard     | +1 shield restored per perfect tap |

Manual runs earn 30 XP per normal wave, 60 XP per boss wave, 2 XP per perfect tap and extra XP for robots and tower cannons. Level-ups apply immediately and stack with refits. Score multipliers leave XP unchanged. Daily earns XP with job bonuses disabled. Autopilot neither earns XP nor uses job bonuses.

### Special attacks and skill trees

Job attacks fire automatically on a beat when a target is in range. Nova fires when at least five hostile shots are on screen, aiming for an escort or exposed boss first. Both are enabled by default and have separate switches in **Settings**. Press **Q** or tap your job attack to cast early. Use **E** or tap the upper arena to fire Nova yourself. A perfect cast shortens the base job cooldown from 12 to 9 seconds. Dash stays manual.

In **Pilot log**, select a job and tap one of its two paths. Each job remembers its own choice. Path changes apply on your next launch and cost nothing. Skills unlock automatically at levels 2, 5 and 8. Level 10 adds the job's mastery to either path. If you level up mid-attack, the new skill takes effect on your next cast.

| Job and attack                                          | First path · Lv 2 / 5 / 8                                               | Second path · Lv 2 / 5 / 8                                            | Mastery · Lv 10              |
| ------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------- |
| Guardian • Aegis sends a shield wall forward            | Bastion restores shield, grants immunity and absorbs bullets for shield | Vanguard doubles wall damage, reflects shots and widens the wall      | Citadel sends a second wall  |
| Ranger • Lance pierces targets straight ahead           | Marksman boosts damage, deals extra boss damage and repeats the beam    | Volley adds side beams, clears bullets and strengthens the side beams | Deep freeze chills survivors |
| Bard • Carol strikes two nearby enemies on three pulses | Harmony restores shield, repairs hull and clears nearby shots           | Discord hits more targets, doubles the last pulse and charges FEVER   | Encore adds two pulses       |

The Pilot log previews each job's hull in your chosen paint. Ship unlocks and flight traits stay independent of the job. Daily and Autopilot use the standard hull and disable job attacks and skills.

### Boss loot and loadouts

Each defeated boss awards one item straight to your collection. Open **Hangar** between runs, choose the job for your next launch, then tap **Weapon** or **Equipment**. Tap a collected item to equip it, replace it or remove it. Each job remembers its own pair. The equipped weapon fires from launch. Cycle back to it with the weapon button or **6**.

| Boss        | Rare weapon                                  | Equipment                                 |
| ----------- | -------------------------------------------- | ----------------------------------------- |
| Santa Prime | Noel Star fires a fan of three or five bolts | Gift Reactor boosts gun damage            |
| Frost King  | Rime Twins slow targets                      | Ice Crown widens Guardian’s Aegis         |
| Nutcracker  | Brass Cannon pierces on every beat           | Royal Sight strengthens Ranger’s Lance    |
| Ginger Snap | Snap Volley bounces off walls                | Icing Plating increases shield capacity   |
| Sugar Plum  | Plum Chime chains lightning                  | Crystal Harp adds targets to Bard’s Carol |
| Krampus     | Ember Fork adds piercing shots on even beats | Coal Engine shortens job cooldowns        |

Drops favor missing items, then lower ranks. Ties favor gear the current job can use. Duplicates raise an item to rank III. Each weapon rank adds 15% of its original damage. After both items reach rank III, further kills grant up to 20 pilot XP until level 10. Daily awards drops with loadouts disabled. Autopilot skips both gear and rewards. The inventory and loadouts are saved in this browser.

## Ground defenses

Look for red turrets with striped barrels on the workshop roofs and bridges. An amber line locks onto your position before the shot. Move off the line or destroy the gun before it fires. The small bars beneath each turret show its remaining armor.

Christmas trains run in alternating directions on their own tracks across the ice. Two gun cars flank a wagon of presents. Each cannon gets one chance to fire per crossing. Hit the striped turret for 200 points before multipliers. Destroying one leaves a burned mount on the moving car. The locomotive and cargo are scenery. A train already on screen finishes its crossing after the wave changes.

A pair of toy tanks crosses the upper lane of each bridge. Each new pair drives in the opposite direction. Their cannons aim independently of their tracks. Lead your shots or aim Nova at the road ahead of them.

Your regular weapons and Nova can destroy ground enemies. Turrets award 200 points and tanks award 300 before multipliers. Both charge FEVER and drop a gold crystal. You can fly over them safely. Only the main enemy formation counts toward clearing a wave.

## Continuous flight

Enemies start moving and taking damage immediately on each wave change, even during boss explosions. Both sides' shots, firing cooldowns, bonus gifts and existing power-ups carry over. Each clear automatically applies a random upgrade for the rest of the run. The upgrade name appears briefly above the controls. At 35 hull or less you always get a full repair.

Catch gold crystals for points. Colored drops grant Overdrive, Shield, Repair, Multishot, Lightning, Freeze, Star immunity or a Mystery reward. Kills, grazes and timed taps charge **FEVER**. When full, it automatically applies rapid fire and double points for 16 beats. Missing taps gradually drains unspent charge.

Bass kicks send a turquoise shockwave from the ship that slows nearby hostile shots and pushes them sideways once. Enemies favor snare accents for their volleys when a snare is close enough to the normal attack beat. Rising energy adds FEVER charge. During a boss fight it also queues a wider spread with a **Surge** warning. The detector estimates percussion from frequency bands, so cues vary with the mix.

Red marks on the beat meter predict enemy volleys. Every fourth consecutive perfect tap deflects nearby enemy shots. Adjust **Beat delay** in Settings if the sound and the meter feel out of sync. Increase the delay when audio reaches your ears after the light. During silence or missing beat data enemies fall back to timed attacks.

Look for reindeer scouts, gift carriers and flying Christmas trees. Serpent convoys arrive on waves 3 and 8 of each ten-wave cycle in Endless. They turn at the edges and drop one row. Shooting a middle segment splits the convoy into two independently moving groups. Gold rings mark the leaders. Pairs of fighters peel off on attack runs. Watch for red rammers, vanishing purple fighters, orange chain bombs, pickup thieves and gold aces. Destroy the cyan generator before attacking protected enemies.

## Winter patrol

The lead enemy type changes between waves and rotates with every ten-wave circuit. It gets the first firing cue. Later flights mix two types. Enemies in a serpent convoy keep their weapons and follow the leader.

| Enemy       | Movement                                 | Attack                                                       |
| ----------- | ---------------------------------------- | ------------------------------------------------------------ |
| Penguin     | Skates across the formation and reverses | Two diagonal shots leave a gap in the middle                 |
| Toy elf     | Hops out of line and lands again         | Two bolts cross just beyond its mittens                      |
| Peppermint  | Circles its formation slot               | A weaving shot aimed at your last position                   |
| Snowman     | Drifts forward and back                  | Two snowballs travel along the same path at different speeds |
| Jingle bell | Swings in a pendulum arc                 | Three shots spread out in a wide fan                         |

## Christmas bosses

A boss arrives every five waves. Destroy both green-shielded escorts to expose it. Dashed lines preview the attack before it fires. Frost King and Krampus enter Overdrive at half health.

| Boss        | Attack                                                     |
| ----------- | ---------------------------------------------------------- |
| Santa Prime | A fan of gifts aimed at your last position                 |
| Frost King  | Snowballs weave in opposing directions                     |
| Nutcracker  | Parallel shots march left and right in alternating volleys |
| Ginger Snap | Cookies bounce once off either wall                        |
| Sugar Plum  | Each ring of stars rotates the gaps in the next volley     |
| Krampus     | Two streams cross in front of your ship                    |

All six appear before the rotation repeats. Endless and Survival share a saved position that advances when a boss arrives, even if it ends your run. Returning pilots with the boss medal start the new rotation at Nutcracker. Daily and Song Run choose their starting boss from the date and beat map respectively.

## Game modes and records

Every mode continues until you lose your last life or choose **End run** in the pause menu. Every tenth clear earns a milestone without pausing the action. The next wave retains your score, equipment and lives. Previous Arcade records and medals remain in the pilot log.

| Mode      | Rules                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Daily     | Waves seeded by UTC date, using Comet and Polar Circuit                                                                        |
| Song Run  | Continuous waves generated from the selected track. Choose Music, load an MP3 with at least eight detected beats, then launch. |
| Endless   | Three lives, escalating enemy speed and health beyond wave ten                                                                 |
| Survival  | One life, unlimited waves                                                                                                      |
| Autopilot | Assisted steering and no career rewards                                                                                        |

Song Run divides the beat intervals across the entire recording into ten sections. Each section influences movement speed, attack accents and the formation pattern. The ten-section sequence repeats at higher difficulty. Bosses and convoys have their own shapes. Waves advance on kills. The selected track loops until the run ends.

The local leaderboard shows the top ten manual results plus daily and song records. Song Run remembers the track name and best score in this browser. The audio itself stays on your device. The ship selector unlocks Bastion after 4 cleared waves, Wisp after 10 and Gemini after 20. Hull colors unlock after 3, 10 and 25 waves. Settings, achievements and progress use local storage when available.

## Sound and graphics

The bundled MP3 streams through an HTML audio element. The beat grid spans its duration at 155 BPM with a 114 ms offset measured from bass attacks. The per-beat percussion data in `js/polar-circuit.js` lets the game stream the bundled track without decoding it in full. For a replacement, update the asset and calibrate `BPM` and `OFFSET` in `js/rhythm.js`. Rebuild `POLAR_MARKS` using the result of this snippet in the local preview's browser console.

```js
const { accents } = await import('./js/beat-worker.js');
const { makeGrid } = await import('./js/rhythm.js');
const bytes = await (await fetch('./audio/polar-circuit.mp3')).arrayBuffer();
const buffer = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(bytes);
console.log(accents(buffer.getChannelData(0), buffer.sampleRate, makeGrid(buffer.duration)));
```

Load one or more local MP3s from Music. Tracks play locally. The browser decodes custom tracks for analysis, so long files can temporarily use considerable memory. A worker finds beats and measures attacks around 76 Hz, 205 Hz and 3.4 kHz. The game caches timestamps and percussion cues for the current playlist. No tracks are uploaded. During loading, stalls or missing beat data, automatic fire continues. Hold Space to speed it up.

Airborne enemies and bosses use cached eight-frame animation loops. Tank treads and turret lights also cycle through eight steps. The flight view layers aurora reflections on the river, ice cliffs, a clock tower, a decorated village tree, workshops, foreground pines, mist and snowfall. Reflections brighten as you fire and during FEVER. Steering shifts nearby objects farther than the distant ground. Reduced motion holds sprites on one pose, freezes decorative scenery and removes snowfall. Bridges and buildings carrying active targets still move through the playfield. High contrast darkens the terrain.

Auto lighting adjusts between Balanced and Fast. Ultra computes indirect lighting every frame. WebGPU adds optional half-resolution bloom over the Canvas2D scene. Choose Fast and Canvas2D to minimize rendering work. Settings also include reduced motion, high contrast and mirrored controls.

## Development

Run `node --test` or `npm test` with Node.js 22. Tests cover clock recovery, full-song playback timing, weapon behavior, boss phases, refits, achievements and seeded Autopilot runs.

- `js/game.js`, `js/bosses.js`, `js/ground.js`, `js/fleet.js`, `js/convoy.js`, `js/loot.js` and `js/combat.js` run the simulation at 120 Hz.
- `js/rhythm.js`, `js/audio.js` and `js/beat-worker.js` handle timing and playback.
- `js/renderer.js`, `js/terrain.js`, `js/landmarks.js`, `js/aircraft.js`, `js/space.js` and `js/bloom.js` draw the arena.
- `js/routes.js` generates daily and music-based encounters.
- `js/main.js`, `js/ui.js` and `js/progress.js` handle controls, menus and saved data.
