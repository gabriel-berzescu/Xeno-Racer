# Xeno-Racer — architecture

A driving simulation for the browser, played on a gamepad (any pad the browser reports with the
`standard` mapping: the Xbox layout) or on the keyboard, by one player or two. TypeScript + Vite + three.js (WebGL2), with a custom
vehicle-dynamics engine running at a fixed 1000 Hz.

Reference machine, for which the budgets below are set and on which the measurements in this document were
taken: a Windows 11 laptop, **RTX 3050 6 GB Laptop GPU**, i5-12600HX, 16 GB RAM, Chrome.
Budget at 1920×1080 on the `high` preset: **60 fps**, ≤ 700 draw calls, ≤ 2.5 M triangles on
screen, ≤ 1.2 GB GPU memory. `low` must hold 60 fps on the Intel UHD iGPU at 1280×720.

## Art direction

Photoreal motorsport at golden hour: the look of a Gran Turismo / Forza photo mode. Warm, low sun,
long soft shadows, atmospheric haze, lush grass and trees, clean modern circuit infrastructure,
deep glossy car paint with clearcoat reflections. Natural, filmic tone mapping (AgX or ACES) —
never oversaturated, never "gamey" neon. The "Xeno" brand shows only in the UI, liveries and
signage: teal `#16e0bd`, hot pink `#ff2e63`, near-black `#0b0c10`, off-white `#eef0f3`.

One circuit is the exception, on purpose: Xenon Ring is a megacity after dark, and there the brand's
colours are the city's light (see Megacity circuits). The rule still holds inside it: dark concrete and
glass, light in thin lines and a few signs, levels set against the bloom so that a line stays a line,
and by day nothing glows.

Hyperion Ring is the other one, the other way: six hundred years on, bright, calm and spacious (see
Orbital circuits). The circuit itself keeps to the rule above, as a heritage circuit would; what stands
round it is white composite, pale glass and living green, with warm window light after dark and no neon.

Halcyon Ring, six thousand years on, is the rule itself, undisturbed: an island, a sea, a sky. What is new
there is in the sky (see The great ring and the atoll), and nothing on the ground argues with it.

Solstice Ring, sixty thousand years on, is the rule in another light: rock, sand, a sky. What is new there is
the light itself, which falls straight down at every hour and changes only its colour (see The ring round its
star and canyon country); the one bright thing a person made is the cloth people sit under.

Alice Ring, six hundred thousand years on, is the rule once more: downs, a lake, a sky. What is new there is one plain hoop across the
start straight with a looking-glass in it (see The looking-glass), and a night with no star in it and one galaxy (`TrackInfo.home`).

## Layout and ownership

| Path | Owner | What |
|---|---|---|
| `src/core/contracts.ts`, `src/core/systems.ts` | lead | Shared types + subsystem APIs. **Do not edit**; ask the lead. |
| `src/core/*` (other) | lead | settings, small shared helpers; `split.ts`: the split-screen geometry, lens, HUD scale and grid slots (pure, shared by render, UI and game) |
| `src/physics/` | lead | rigid body, tires, suspension, drivetrain, aero, collisions, assists |
| `src/cars/` | lead | car roster (`CARS`, `getCar`) — physics + visual + sound specs; `CAR_LINEUP` is the same cars in the order the menus list them (the road cars by power to weight, then the racing cars by pace), where `CARS` keeps the order they were added in, which tests and benchmarks take cars from by position |
| `src/game/`, `src/main.ts` | lead | game loop, race logic, timing, ghosts, championship (`championship.ts`: pure scoring, standings and persistence), weather that changes during a race (`weather.ts`: the plan, the timeline and the director, pure; the rules of a legal forecast are in `src/core/forecast.ts`), integration |
| `src/track/` | track | track definitions, spline/runtime queries, road/terrain/scenery meshes |
| `src/render/` | render | renderer, post-processing, sky/sun/env map, cameras, particle FX, skidmarks |
| `src/carvis/` | carvis | procedural car models (`bodies/`: a blueprint per body style; the single-seater's two eras in `formula.ts` + `formulaParts.ts`, the Volta's 2026 car, and `formula04.ts` + `formula04Parts.ts`, the Dieci's 2004 one; the hypercar's body in `hyper.ts` + `hyperParts.ts`), the mesher (`polygonize.ts`: surface nets, and dual contouring with hard edges for a body that asks, `Blueprint.sharp`), wheels, lights, liveries, cockpit (`layouts.ts`: where a car's eye, cameras and lamps are, `formulaCockpit` for the single-seaters) |
| `src/audio/` | audio | engine synthesis, tires, wind, impacts, UI sounds, music: the menu theme (`music.ts`) and the albums, one player (`album-player.ts`) for the shuffle of whoever drives and for a song chosen in the Paddock; which of the three sources is heard is decided in one place (`applyMusic` in `index.ts`) |
| `src/input/` | ui | gamepad + keyboard → `InputFrame` |
| `src/ui/` | ui | HUD, menus, settings screens (DOM/CSS overlay in `#ui`) |
| `src/ai/` | ai | racing line, AI drivers |
| `sandbox/<owner>.html` + `sandbox/<owner>/*` | each owner | standalone dev page for the subsystem |
| `public/assets/<owner>/` | each owner | downloaded assets + `CREDITS.md` |
| `tests/<owner>*.test.ts` | each owner | vitest (headless) tests |
| `tests/<car>.test.ts` | lead | a car's promises in numbers (`mammoth`, `volta`, `dieci`, `taccola`), beside its look (`carvis-suv`, `carvis-formula`, `carvis-formula04`, `carvis-hyper`) and its voice (`audio-<car>`) |
| `previews/<car>/` | audio | git-ignored: a car's voice rendered to MP3s and spectrograms to listen to (`sandbox/audio/lab/<car>-previews.ts`) |

Each module exposes its public API from `src/<module>/index.ts`, matching `src/core/systems.ts`
exactly. Modules never import each other's internals — only `core/*`, `cars`, and other
modules' `index.ts` where `systems.ts` says so.

## Data flow per frame

```
InputSystem.poll ─► game (steering filter, assists) ─► CarControls ─► physics (1000 Hz substeps)
                                                                         │
                                         VehicleState[] ◄────────────────┘
        ┌───────────────┬────────────────┬───────────────┬──────────────┐
   CarVisual.update  EffectsSystem   CarSound.update   CameraRig      HudState → UI
        └───────────────┴──── RenderSystem.render(camera) ┘
```

Split screen (two humans, one canvas) has the same flow with the camera-dependent half done twice: see below.

Crash damage (Settings: Damage, Off / Visual / Full) is a deterministic fold over the impacts of a car, kept by the car's
visual (it watches `VehicleState.impactCount`) and rebuilt by replays from the events they stamped:

```
VehicleState ─ImpactObserver─► DamageEvent ─CarDamage─► dents, marks, lamps, glass, zones      src/core/damage.ts  (how it looks)
                                                   └─► MechState ─mechanicalEffects─► MechEffects  src/core/mechanical.ts  (how it drives)
                                                          ├─► Vehicle.setDamage     toe and camber per wheel, downforce per axle that has some, torque
                                                          ├─► AIDriver.setDamage    the driver works with the car it has
                                                          ├─► the wheels the car visual draws, and HudDamage → src/ui/hud/damage.ts
```

`MechLink` (src/game/mechsync.ts) puts a car's record on its physics and its driver whenever it changes, in Full only, and
takes it off again outside it. Cars are rebuilt for a restart or a round (repaired); a reset to the track touches nothing.

A car is only hurt in the ways it has. What a hit can take from it is read off the car (`mechanicalProfile(def)`, from its own lift areas, mass and
engine position) and kept with its record (`MechState.profile`; a record made without a car is one that has everything). `mechanicalEffects` (the
physics, the AI, the drawn wheels) and `mechanicalReport` (the HUD) both read it, so they cannot disagree: a part of the indicator lights exactly when
the hit changed how that car drives. `Vehicle.setDamage` also refuses to scale a lift area that is not downforce, whatever it is handed.

| the nose and tail can lose | Vanta GT | Kestrel R | Ronin 86 | LMP-X | Mammoth | Volta | Dieci | Taccola |
|---|---|---|---|---|---|---|---|---|
| front and rear downforce (to 60 %) | yes | no: a lip and a ducktail | no: the same | yes, a great deal | no: its aero is lift | yes, a great deal, its flaps open or shut | yes, the most | yes, its wing up or down |
| engine power (up to 10 %, heavy nose hits) | yes | yes | yes | no: radiators in the side pods | yes | no: radiators in the sidepods | no: radiators in the sidepods | yes: its radiators are in its nose |
| the rear wheels pushed out of line (a trace, tail hits) | yes | yes | yes | yes | yes | yes | yes | yes |

The wheels are every car's (toe and camber, from the hits along the flank). The indicator shows a nose by its downforce where the car has any and by its
engine where not (so a Mammoth's stays dark until a hit reaches the radiator), and a tail by its downforce or by the trace of toe (never worse than Light).
It draws the car in the outline of its body style (`HudDamage.style`, from `CarVisualSpec.style`): a teardrop for the road cars, the Taccola among them, a brick with flared arches
for the Mammoth, a prototype with its front and rear wings for the LMP-X, an open-wheeler for the Volta and the Dieci (a front wing, a narrow nose, the wheels
out on their arms, sidepods narrowing to the gearbox, a rear wing), each with its own wheels and zone splits (`SHAPES` in `src/ui/hud/damage.ts`).

Track: `loadTrackRuntime(id)` is headless (physics/AI/tests use it); `buildTrackScene()` makes the
visible world. Physics asks the track `groundAt()` for every wheel every substep and `project()`
for barrier collisions — they must be fast and allocation-free.

## Split screen

Two humans on one screen (races and free roam, `RaceConfig.player2`). The simulation is the same, once per frame; what is doubled
is everything that belongs to a view.

- **Who is who:** `Game.drivers` holds one `Driver` per human in seat order (seat 0 is player 1): their car, their `CameraRig`,
  steering filter, banners, spotter state and the lap they are on. A single-player race has one driver and runs the same code with
  the same numbers as before.
- **Input:** `XenoInputSystem.bindPlayers(a, b)` gives each seat a device: a pad index, or a half of the keyboard. `poll()` still
  returns the one merged frame the menus use, whose navigation is the union of the devices (or only the pad that paused a race:
  `menuOwner`); `players[seat]` are the drivers' own frames and read their own device only. A seat whose pad is unplugged is
  reported by `missingSeat()` and the game pauses.
- **The keyboard is two halves** (`KEY_HALVES` in `src/input/bindings.ts`): W A S D with Space, F, Q, E, C, V, R, and the arrows
  with Enter, ', [, ], ., /, Backspace. Each is a whole set of driving keys laid out as the pad is (stick, A, B, LB and RB, Y, the
  stick's click, Back), by physical key (`KeyboardEvent.code`), with no Ctrl, Alt or Shift: the browser cannot tell a left
  modifier from a right one, so one player's held Ctrl with the other's W would be Ctrl+W, which closes the tab and which a page
  cannot stop, and five Shift presses in a row call up the Sticky Keys prompt of Windows. One player, and a seat that is alone on
  the keyboard, reads both halves as one set (and I J K L to look around); two seats on the keyboard read a half each, with no
  free look, H, T and N for both and Esc as nobody's in particular. The halves are menu keys as a pad's buttons are: the four
  directions move, the handbrake key confirms, the gear keys step the tabs. A keyboard cannot always read six keys held at once
  (which ones it drops depends on the keyboard): the game cannot see a key that never arrives, so the players step has a key check
  where the players hold their keys and see which light.
- **Who sits where** is the game's (`Game.seatPicks`): what each seat was given in the players step of a two-player setup, a
  half of the keyboard, a controller, or nothing. `src/input/seats.ts` has the rules, pure: the list a seat steps through
  (`stepSeatPick`: keyboard left, keyboard right, the controllers, off; a device the other seat holds is taken from it and the
  two swap, and a seat with nothing to give passes over it), what the seats start with (`startingPicks`: player 1 what the menus were last driven with, player 2 a controller
  nobody holds or a half of the keyboard) and the seat a controller takes when A is pressed on it while the step is on show
  (`seatForNewPad`, through `beginJoin` / `takeJoiner`). Both seats picked, the input is bound to them and the race is a split
  screen. One picked, the race is that player's alone, every device drives them as in any one-player race, and if it is player 2
  they race under their own name with their own aids (`RaceConfig.soloSeat`). None, and there is nobody to race.
- **Render:** `setSplit(layout)` cuts the canvas into two views (`src/core/split.ts`: a 4 px gap, rows or columns). The post chain
  (one `EffectComposer`) works at the size of a view and `renderViews()` runs it twice a frame, each time into its own viewport, so
  bloom, AO, SMAA, motion blur, sun shafts, wet-road reflections and windscreen droplets are the 1P passes. A view has its own
  camera, the rain on its glass and its wiper clock (`ViewState`), its blur history, the street lamps nearest its car, and a **set of
  sun cascades of its own** (`SunShadows.sets`: two sets of lights, one in the scene at a time, so the number of lights and every lit
  shader are the same as in 1P; the far cascade of the second set refreshes a frame after the first's, so no frame redraws both). Just before a view is drawn the game's `prepare(i)` points everything else that depends on the camera
  at it: `TrackScene.update(dt, camera)`, `EffectsSystem.view()` (the rain box, the nearest lights, the sort of smoke and spray), and
  which car shows its cockpit and its real headlight beams (`CarVisual.setBeams`; the other human's car has the soft glow an opponent
  has). The first view's draw updates the scene's matrices and the second skips it. Mirrors are off. While the screen is split the
  graphics are run as `splitGraphics()` says (Ultra's 1.25 supersampling at 1.0; the saved settings are not touched).
- **No shader after the start:** a split frame has the same lights, passes and buffer size for both views, so every program is built
  behind the loading screen (`precompile()` with the first view's lights, then one hidden `renderViewsNow()` through both views) and
  `renderer.info.programs` does not grow once the lights go out.
- **Audio:** WebAudio has one listener. A human's car is placed from their own camera and moved into player 1's listener frame (a
  small left/right swing tells the two engines apart), opponents are heard from the nearer human, and each human's gains are trimmed
  so that two player voices are not twice as loud (`src/audio/spatial.ts`).
- **UI:** `UISystem.setSplit(layout)` shows one HUD per seat in a pane over its view (`src/ui/hud/panes.ts`) and a divider;
  `updateHud(state, seat)` feeds each. `PlayersInfo` tells the setup's players step and the pause menu who plays on what (`seats`: a half of the keyboard, a controller, or off).
- **Aids:** each seat has a set of its own (`Settings.assists` for seat 0, `Settings.assists2` for seat 1: the gearbox, ABS, TCS, ESC, the steering assist, the
  driving line and the braking assist), given to the car of that seat when it is built and whenever the settings change (`assistsOfSeat`, `carAssists`); see
  Driving aids below. An old save that has only `assists` starts player 2 with a copy of it.
- **Session:** `Entrant.seat` marks the humans. Each has their own lap reference, stored best and results row, and `RaceResults.duel`
  says who beat whom.

## Terrain shade: where the hills hide the sun

The sun's cascades (`shadows.ts`) reach a few hundred metres and carry what casts into them; the terrain casts into nothing. A low sun that had
set behind a ridge two kilometres away still glinted on the cars, lit the grass, threw long shadows of the trees and coloured the haze in front of
the hill. The **sun visibility map** answers the question the cascades cannot, for the whole height field, with one texture lookup per fragment.
Where the hills leave a circuit in the sun (every circuit at its morning and its noon) no map is put to use, every lit program takes the old branch
and the picture is the old one to the pixel. Physics wins: no circuit's sun direction or time of day was moved to make a place look right.

- **What is stored** (`src/render/sunVisibility.ts`, pure maths): the horizon height `H(x, z) = max over u > 0 of T(p + u a) - u tan E`, a running
  maximum along the sun's azimuth `a`, so a point is lit when `y >= H`. One 2D texture holds the answer for every height (a road, a car roof, a hilltop,
  the air along a view ray). The grid is laid out in the sun's frame (u toward the sun, v across) so the sweep is a plain scan of rows with no interpolation
  between them. The sun is a disc: the sweeps run once for the lower limb and once for the upper one (the drawn disc's radius, `SUN_ANGULAR_RADIUS`) and also
  keep the *distance* to the ground that sets each horizon, which is the slope of the horizon line in height. Four floats per node, `[H_lo - yRef, H_hi - yRef,
  1/(u_lo dt), 1/(u_hi dt)]`, give `q = max((H_lo - y)/(u_lo dt), 1 + (H_hi - y)/(u_hi dt))` and the visible share of the disc is `smoothstep(1 - clamp(q))`:
  the penumbra comes out of the geometry (27 m of height behind a ridge a kilometre away, half a metre behind an embankment at 20 m), and a near bank
  with a far mountain behind it is two lines, not one blur (a plain "between two heights" model got that badly wrong).
- **Two grids in one atlas** (`src/render/sunVisMap.ts`): a coarse grid (40 m) over all the terrain that is drawn (nothing beyond it hides the sun) and a fine
  one (4 m, grown to fit: 5 m on the largest circuit) around the circuit and 140 m of margin, whose rows start where the coarse map left off. One RGBA32F
  `DataTexture` (3 to 9 MB; half floats where the GPU cannot filter 32-bit ones), fine block above coarse. three clones the textures in `ShaderLib` uniforms
  for every material, so the texture is a `SharedDataTexture` (`clone()` returns itself): one object, one upload, whatever the number of programs. The CPU's grids
  read the atlas in place (`readGrid` with `base` and `rowStride`), so `SunVisMap.visibilityAt` is the GLSL's twin on the same bytes.
- **Made** while the track loads, in slices of 25 ms with a yield to the browser between them: `Game.ensureTrack` hands the scene's `TrackScene.terrain`
  (a `TerrainSource`: the drawn height, the drawn extent, the circuit's bounds) to `RenderSystem.setTerrain`, which starts the map and does not wait for it;
  `precompile()` does, in the seconds the shader compiler takes and the page spends waiting (so the map costs the load nothing). Deterministic, keyed by
  (circuit, sun): the same pair is not made twice, another hour on a kept scene is made again, a newer call overtakes an older one, and a map that cannot be made is
  logged and leaves the picture as it was (a refinement is no reason for a race not to start). `TrackRuntimeImpl.drawnHeight` is the height as it is drawn: the road's carve
  inside its corridor (a cheap test of the spatial grid's cells), the baked terrain field everywhere else (the field alone is wrong inside the corridor, where a cut looked like a wall).
- **Active** only where the sun does not reach at least `ACTIVE_SHADE` (0.5 %) of the circuit's surroundings (the fine grid's nodes inside its bounds), or when the
  sun is altogether below the horizon (the shader answers "dark" without a lookup): the far side of some mountain is no reason to touch a noon. Inactive: `xrSunVis[0].w`
  (the strength) is 0, the shaders return 1 at the first line, nothing else of the picture changes. The strength is the weather's own `shadowIntensity`: a rain deck casts no shade for a hill to take away.
  At night the light-casting body is the moon (42 degrees up): the same map is made for its direction at no cost, and no hill is high enough to hide it, so it is idle.
- **Where it is applied** (`src/render/shaderPatches.ts`, GLSL `SUNVIS_PARS`: `xrSunVisAt(world position)`): the lights block scales light 0 (the sun) by the share the fragment sees,
  diffuse *and* specular, outside the `receiveShadow` test (so the grass, the trees, the cars, the barriers, the buildings, the water and the snow's sparkle all agree; `xrSunVG` is the
  per-fragment value the rest read). Also the particles' vertex stage (`fx/particleShaders.ts`: puffs, mist, chips and the snowfall), the trees'
  translucency (`track/scene/trees.ts`), the snow's glitter (`track/scene/snow.ts`) and the driving line's fog (`drivingLine.ts`). The lookup has no branch that depends on the fragment (both grids are read,
  the one the point is not in clamped to its block's edge and weighted 0): a version with three paths through it made the shader compiler take 0.7 s longer over the programs of a race.
  The cascades themselves stay as they are, but where the terrain hides the sun from everything a view's cascades cover (`coveredByShade`: the focus and a ring of 8 points at 0.8 of the far cascade's radius,
  all at the height of the tallest caster, nothing above a hundredth of the disc) `RenderSystem.fitSun` stops drawing them (`shadowsLive`, per view) and sets their shadow intensity to 0
  (`SunShadows.setDark`), which every shadow-receiving program already answers with a uniform early-out, before the taps: in the shade the frame is shorter than it was (Aurelia at golden hour
  4.5 ms of GPU against 3.6, Kuroyama 7.6 against 5.1).
- **Haze** (`atmosphere.ts`, `environment.ts`, the fog chunks): the atmosphere model keeps the sun's single-scattering part of every fog-table entry apart from the sky's
  (`SkyModel.fogTableSun`, 60 to 94 % of the horizon's luminance; `EnvSolution.fogTableSun` goes through the same desaturation, scaling and deck flattening, clamped below the total).
  The sunlit share of the view ray (`xrSunHaze`: five taps of the coarse grid, at equal fog factor, placed by the closed form of `F = 1 - exp(-d^2 z^2 - rain z)`) is worked out at the vertices
  (`fog_pars_vertex`/`fog_vertex`, varying `vFogSun`: it varies over kilometres of air, and five reads per fragment made the programs a second slower to build and the frame slower to draw), and
  `xrFogColorLit` scales the sun part of the colour by it and keeps none of it in the shade (`SHADE_HAZE_GLOW` is 0, and a dial): the view ray to a ridge that hides the sun runs inside that ridge's shadow,
  so the air in front of it is lit by the sky alone, the table's sky part (the model's multiple scattering: one dim grey, the same toward the sun and away from it, 6 to 15 % of the glow's luminance at dawn, golden hour,
  dusk and morning, `render-sunvis-haze.test.ts` checks it). The hills in front of a hidden sun are silhouettes, darker and cooler than the glow of the sky above the ridge, the farther ridges paler from the air between.
  (A quarter of the sun's part was kept at first, as the glow of the sky above the ridge, and the hills were a bright warm tan: the quarter was the glow, the sky's part never was.) The sky itself keeps its glow; a ray
  in the sun gets the old colour bit for bit (`sunlitHaze` and `hazeSunShare` are the CPU twins, tested for it).
- **The shade fill** (`src/render/shadeFill.ts`): the light of a circuit with the sun behind a ridge is the sky's alone, dimmer and bluer than the look was set for, and the shade read dark, flat
  and teal. `shadeFill` is a diffuse-only `HemisphereLight` (no glints; always in the scene, at intensity 0 while no map is on, so that the programs of a race do not depend on what the map makes of it) whose
  axis points at the sun, a little up; its sky side is the colour of the horizon's glow there (35 % toward the sun's own, 25 % toward grey), its ground side the same hue, a quarter as strong. It gives back `fillGain` (0.5) of the sun
  a surface at a typical slant loses (`sunSlant(sin elevation)`: the ground catches sin(elevation) of the sun, what stands on it a quarter, so a sun 3 degrees up has hardly anything to give back and one at
  8 degrees a little), which keeps a shaded surface dimmer than the sun made it. Its intensity per view is the shade the view's car is in (`1 - visibilityAt(focus)`, smoothed over half a second so that a long penumbra
  shows no step) and nothing else: the ground is as dark looking toward the sun as looking away from it. `render.fillGain` and `render.sunVis.hazeGlow` are the dials.
- **Cost** (high, 1600 x 900, vsync off; GPU ms per frame): on a spot in the sun while a map is on (Aurelia, golden hour) the map costs +0.2 (4.7 with the strength at 0, 4.9 at 1, in alternating blocks of one session:
  most of it is the haze at the vertices, +0.15); at noon, where no map is put to use, nothing measurable; in the shade less than before, because the cascades are not drawn (Aurelia 4.6 against 3.7, Kuroyama 7.5 against
  4.8, against the commit this branch started from). The map takes 0.1 to 0.6 s of CPU in slices (3 to 9 MB), hidden in the compile; a race loads in the time it did (8.5 s against 8.2 on Aurelia, within the noise).
  A lit program has one more sampler (14 of the 16 units on the terrain's on High, 15 on Ultra).
- **Parity.** A branch against the commit it started from, five circuits at morning and noon, three spots a lap, chase and cockpit, 1280x720 with SMAA, the car and the camera posed by hand (its state rounded, so
  that two builds pose it by the same numbers) and the frame counter that seeds the film grain pinned: 57 of the 60 pictures identical to the bit but for a few speckles on the car's silhouette, the other 3 within
  0.05 levels of the mean (leaves). Without the rounding the pictures differ by up to 0.17 levels at the edges of thin things, as much as two runs of one build do.
- **Probes and tests:** `tests/render-sunvis.test.ts` (a synthetic ridge: behind it dark, above its shadow line lit, a penumbra that grows with distance and rises monotonically, the sun overhead lights everything,
  two occluders against a march), `render-sunvis-gpu.test.ts` (the GLSL emulated in TS against the CPU twin and against a fresh independent field), `render-sunvis-haze.test.ts` (the sun's part never above the total, a fully
  shadowed ray keeps only the sky's part, which is dim, cool and the same in every direction, a fully lit one is the old colour, the shape of the patches), `render-sunvismap.test.ts` (the map of a race: caching, overtaking, a failing terrain, the weather, half floats),
  `render-shadows-dark.test.ts`, `render-shadefill.test.ts`, `track-drawn-height.test.ts`; `tests/probes/sunvis-probe.test.ts` (`SUNVIS_PROBE=1`) prints the map's verdict along every circuit's centreline against a march of the same ground.

## Winter circuits

A circuit with `TrackInfo.winter` (Isvik: packed snow, a frozen lake, snowbanks for walls) is one flag that every system reads for its own
purpose. Nothing else changes for the other circuits: a road circuit gets the very same objects, numbers and shaders as before.

- **Surfaces** (`src/physics/surfaces.ts`): `snow` (packed road, 0.50 of dry asphalt), `ice` (the studded lake, 0.40) and `deepsnow` (beside
  the road, 0.32, with ploughing drag and a heavy rolling term). `SurfaceProps.fresh` is the grip kept under a heavy fall of fresh snow: on a
  winter circuit the world's `wetness` *is* that snow (`wetGripFactor`), so no water film, no aquaplaning and no wet-tyre window.
- **Tyres** (`src/physics/compound.ts`): `fitCar(def, track)` returns the car itself on a road circuit and a copy on studded winter tyres on
  a winter one; `PhysicsWorld.addVehicle`, `AIDriver` and the steering filter all read the fitted car, so physics, AI and aids agree. A studded
  tyre peaks later (10 degrees, slip ratio 0.16), falls off gently (`slideRatio` 0.9) and hardly minds load: the car slides without letting go.
  The studded tyre keeps the all-terrain trait of the tyre it replaces (the Mammoth's) and drops the slick one (the LMP-X's, the Volta's and the Dieci's), see below. The thermal model runs in air at -6 degrees (`WINTER_AMBIENT_C`). The stick is scaled to the grip of the snow or the ice under the front
  wheels (`SteeringFilter`): full stick asks for what the tyres can use there, not what they could on asphalt.
- **Soft barriers:** `BarrierKind` `snowbank` sets `TrackPoint.softLeft/softRight`. `Vehicle.resolveBank` is a spring and a damper that
  stiffens with depth, gives back a fifth of what it took and drags the flank along it, with a hard stop at 3.5 m (the frozen ground under
  it). The hit is an `ImpactKind` `snow` at a third of its closing speed (`damage.ts` counts it as a wall hit of that strength).
- **Track** (`src/track/defs/isvik.ts`): laid out with `turtleVerts` (corner deflection, radius, edge length; two free edges close the loop).
  `TrackDef.winter` picks the road and the ground surface and the patches of ice; the runtime keeps them as per-sample channels (`roadSurf`,
  `farSurf`) next to the bands, and `terrain.frozen` makes a level lake with a shore and bakes the ice into a mask the lake shader reads.
- **Scene** (`src/track/scene/{snow,winter,winterProps,winterDetail}.ts`): the snow ground, the packed road with its polished lane and the
  ice are patched `MeshStandardMaterial`s (sparkle from the light list, a bump from screen-space derivatives, blue shadows from the ground
  bounce); the snowbanks are extruded from the road's own wall line, lumpy with noise; spruce, pine and birch are the instanced trees with
  snow on their planes. Red cabins, the paddock, the poles on the ice, the reeds and the crowds are instanced and keep clear of each other.
  The conifers and birches do not cast their shadows from their needle cards: `shadowProxy` in `trees.ts` draws a hull (five tiers of seven
  sides, about 70 triangles, with a 16 by 16 noise cut at the alpha test for the gaps between the sprays) or a bare trunk with the very same
  instance matrices, and the cards cast nothing. In the picture the proxy is a program that puts its vertices outside the view, so it is
  free there. A forest of alpha-tested cards, drawn again into every cascade of the sun, was two thirds of the shadows' GPU time: over a
  whole lap at 1920x1080 High the split screen went from 13.5 ms (p95 17.6) to 10.1 ms (p95 11.9) and one view from 8.4 (10.6) to 7.5 (8.7)
  (`sandbox/render/perfab.mjs` switches one thing of the scene off at a time, interleaved with the rest, and says what it saves).
- **Light and weather** (`src/render/presets.ts`, `environment.ts`): `TOD_WINTER` (a low sun, a blue hour) and `WEATHER_WINTER`
  (`rain` is a snowfall, `storm` a blizzard; the clear, cloudy and overcast skies are the ordinary ones), a ground albedo of 0.8 for the
  bounce, and an aurora in the sky shader (two curtains, a few texture reads, only on a clear winter night). `wet/snowfall.ts` is the
  `RainField`'s twin: flakes as capsules in the same camera-local box. `effects.ts` throws powder (the mist pool, lit by the whole sky), a
  burst for a snowbank, and the exhaust plumes of the cold. The snow reaches the windscreen as a seventh of the rain, the headlights and
  the floodlights are dimmed (snow gives back five times the light of asphalt). The weather pipeline (`WeatherState`, the forecast, the
  HUD chip) is unchanged: only its words (`ui/format.ts`, `game/weather.ts`) and icons say snow.
- **AI** (`src/ai`): `lineSurfaces` gives the speed profile the grip under every point of the line (the ice is slower than the snow); a
  winter driver is always in the cautious mode of a wet road and keeps off the snowbanks; lane changes move at the speed the surface's grip
  allows, the throttle is limited to what the friction circle leaves the driven axle, and a car that has let go points its wheels where it is
  travelling and lifts. `tests/probes/winter-laps.test.ts` and the pack probes measure all of it.
- **Audio** (`src/audio`): snow and ice are two more surface voices of the chassis (a crunch that follows the speed; the ratchet of studs),
  a sliding tyre on snow hisses where asphalt squeals, a snowbank is a low whump, and the weather node's `WCTL.SNOW` turns the rain bed into
  a wind (no drops, no thunder).
- **Driving guide** (`src/ai/guide.ts`, the driving line and the braking assist): the winter driver's line and profile for the human's car: the studded tyres
  (`fitCar`), the grip under each point of the line (`ProfileJob.surfaceFactor`: packed snow, the ice of the lake, the fresh snow lying on it as the road's
  "water"), the line that keeps off the snowbanks. What the car can brake at is that of the ground it is on (`DrivingGuide.brakeAt(speed, s)`,
  `brakeGripAt`), so the colours go amber and red where a car on snow or ice has to brake, not where one on asphalt would. The ribbon itself is more opaque on a
  winter circuit (`LINE.alphaWinter`, 0.9 against 0.66): snow in the headlights is far brighter than asphalt, and a thinner ribbon came out a pale ghost of its colour.

## Megacity circuits

Xenon Ring is a grand-prix circuit through a megacity, made to be raced after dark. What makes it one is three switches, each read by the system
it belongs to: `TrackInfo.megacity` (the air), `CityDef.style: 'neon'` (the city) and `SceneryDef.neon` (the light along the road). A circuit that
sets none of them gets the very same objects, numbers and shader programs as before.

- **Track** (`src/track/defs/xenon.ts`): the turtle layout, clockwise; the Datastream and the edge into the last corner are the free ones. The city
  stands on a slope (one `tilts` entry: 3 % down from north to south, levelling out at both ends) and the road's profile follows it, so that cut and
  fill stay under a metre and the towers stand on the ground they seem to; no mountains: the horizon is towers. A wall on both sides of every metre
  (`fence` by default, tyre walls behind asphalt aprons outside the braking zones, a tunnel), asphalt or concrete to its foot, `paved`.
  The lap's brief is in numbers in `tests/xenon.test.ts`; `TRACKLAPS=xenon npx vitest run tests/probes/track-laps.test.ts` laps a circuit with every
  car and prints the lap times, the hits and the speed each corner is taken at (it was the design tool).
- **The air** (`src/render/environment.ts`, `MEGACITY`): `EnvironmentSettings.megacity` is set by the game from the track, as `winter` is, and is part
  of the environment key. With the dark (`smoothstep(0.25, 0.95, darkness)`: a storm at noon brings some of it) the solver adds the light of the
  city (`EnvSolution.city`: violet, about the luminance of a night's own haze again) to the fog table on every side, to the haze the clouds fade
  into and the cumulus' ambient (they are lit from below), to the deck's colours under rain (0.85 of it in the mist, 0.3 overhead), and 0.3 of
  it to the sky's ambient; the sky shader adds it toward the horizon (`uCity`: `0.92 exp(-5.5 y) + 0.08`, black for everyone else). The air is 1.3
  times as hazy by day and 2.3 times after dark (the towers a kilometre away stand in haze, which is most of the depth of the picture), and a
  tenth of the stars are left. By day `city` is black and the fog table and the ambient are the plain sky's to the bit. `blendInto` carries it
  through a weather that changes.
- **The city** (`src/track/scene/megacity.ts`, `megaSolids.ts`, `megaLandmarks.ts`, `cyberFacade.ts`; `cityLots.ts` is what it shares with the harbour
  town): `buildCity` branches once on the style, and Porto Vela's path, `facade.ts` and its program are untouched. Street rows of towers (24 to 60 m of
  street front, 25 to 110 m tall) in the (s, d) street coordinates of `city.ts`, pushed back where the pits, a stand or a TV camera hold the ground;
  megatowers on two street grids behind them and in the middle of the circuit, taller toward the middle of town (`skyline.top`). A tower is a stack
  of prisms on a convex footprint (podium, shaft, setbacks or a taper, a crown); what is on its walls is drawn by one shader on plain quads with uv
  in metres: glass curtain walls, concrete with strip windows, podiums of shop fronts, lit rooms (uneven from floor to floor and tower to tower),
  lines of light along crowns, edges and floors, and signs in xeno-glyphs (strokes switched on at random between the nodes of a small lattice: no
  writing system, no font), some scrolling, stuttering or swept by a scan line, all from one clock. Far away the windows and the glyphs fade to their
  mean by screen-space derivatives. Two landmarks: the Spire (`LandmarkDef.kind: 'spire'`, 400 m, eight-sided, inside the corner named for it) and
  the arcology (`'arcology'`: three tiers over the tunnel, its end walls a metre and a half behind the portal planes with a recess the size of the
  portal wall, so that the portals read as its mouths; it encloses the mound `rocks.ts` builds over the tube). Skyways cross the road where
  `CityDef.skyways` asks. Geometry is merged per cell of a map grid (street rows cast shadows when near, megatowers never, the small things
  are drawn near the camera only); the aircraft warning lights are one draw call of points, drawn at zero alpha by day so that their program exists
  if a storm darkens a race. The ground (`XR_CITY_NEON` in `terrainMat.ts`) is asphalt everywhere, paving at the towers' feet and a faint spill of
  light after dark; no tufts. About 108 k triangles in 122 meshes for the whole city.
- **The neon** (`src/track/scene/neon.ts` and `neonKit`, `neonStrips`, `neonRings`, `neonTunnel`, `neonHolo`, `neonSky`): everything that glows along
  the road is one of two materials: `tube`, a lit diffuser (pale by day) whose emissive is the vertex colour times a level that follows the
  darkness, and `glow`, the light a tube throws on what is next to it, painted on as an additive sheet (emissive surfaces light nothing by
  themselves), with the lamp pools' blend so that the wet road's alpha flag survives. A strip along the top of each wall all the way round (teal
  left, pink right), eased from mount to mount so the line never breaks; rings over the road (a steel frame carrying three tubes, its feet on
  plinths outside the barriers and reserved before the props are built, `reserveNeon`; the start line's stands just past the gantry and holds it);
  hoops round the tunnel's lining every 24 m in the three colours in turn and an arch round each mouth (`TunnelDef.dark` gives the tunnel a darker
  lining for them to carry; the tunnel's tubes are lit by day too, and the hoops' crowns join the lamp list so that a car is lit inside);
  two see-through bands of display segments over the Halo's road, scrolling against each other (`NeonDef.hologram`, one draw call); and three
  lanes of traffic in the sky, one instanced draw call moved in the vertex shader. In the wet the strips, rings and hoops are opaque and write
  depth, so the road's screen-space reflections pick them up, and the painted glow drops to 55 %. 37 meshes and 58 k triangles in all.
- **Street lamps with a colour** (`NeonDef.lampTint`): the tint's hue at the warm white's luminance (`lampTintFactors` in `wet.ts`), on the heads, the
  pools on the dry road and the wet road's own lamp light, and published beside the heads (`userData.xrLampTint`) for the render side: the eight
  lamps that light every lit material (`RenderSystem.updateLamps`), the lit rain and the halos. With no tint every number is the one it was.
- **No shader after the start** holds: every material is in the scene when it is built, and `renderer.info.programs` stays at 78 from the grid to the
  flag of a twelve-car night race whose rain clears.
- **Cost** (High, 1920x1080, a night race of twelve, sampled every 2.5 s round a lap): 381 draw calls and 1.38 M triangles on average, 594 and
  2.0 M at the most. Porto Vela in the same race, run
  side by side: 447 and 1.66 M on average, 774 and 2.27 M at the most, and a frame a tenth longer.
- **The Xeno Cup** comes to Xenon Ring once, in round six of ten, the last one on the ground: the night in the rain that clears. (The cup came
  to five circuits twice while there were fewer; a season saved then keeps its calendar: `tests/championship.test.ts`, `tests/isvik.test.ts`.)

## Orbital circuits

Hyperion Ring lies on the floor of an orbital ring: a habitat that turns about an axis 22.4 km overhead, in orbit around Saturn, six hundred
years from now. The race is a heritage event (the circuit is built the way circuits were, and the cars are the game's own); the future is
everything round it. What makes a circuit one of these is `TrackInfo.orbital` (an `OrbitalRing`: the radius of the floor, the lowest line of it
under the circuit, the two rims, the height of the canopy), which the game hands to the environment as it does `winter` and `megacity`, and
`TerrainParams.ring` (the same floor, for the ground). A circuit that sets neither gets the very same objects, numbers and shader programs as
before: the sky's ordinary program is the same source with `XR_ORBITAL` undefined.

- **The physics is untouched**, by decision: gravity is 1 g, straight down, everywhere. A floor 22.4 km from the axis weighs 1 g when the ring
  turns once in five minutes (`g = w^2 r`), which is where the length of its day comes from; what a real ring would add is left out (a car driving with
  the spin weighs more and one driving against it less: 1.39 g and 0.68 g at 300 km/h on this one, and its two long straights run that way). The floor is flat under the
  circuit: the ring's rise starts 980 m from its lowest line, where the true circle would stand 21 m up, a hill nobody could see and the cars
  would feel.
- **Track** (`src/track/defs/hyperion.ts`): the turtle layout, counter-clockwise, turned a quarter to the left so that the start straight runs
  north, along the ring (the land ahead of the grid is the land that climbs into the sky); the Edge and the edge into the last corner are the free
  ones. The ring's axis is world x: north and south are the way the floor curls, the rims are east and west, and the circuit lies 240 m inside the
  western one, with the Edge on a terrace 15 m above the park. Grass, gravel, armco and tyres; an oak forest; a lake inside the circuit. The lap's
  brief is in numbers in `tests/hyperion.test.ts`.
- **The ground** (`ringRise` in `src/track/terrain.ts`): the terrain function gains the rise of the cylinder away from its lowest line (none
  within `flat` metres, the true circle from `full` on, a smoothstep between), a bank at each rim, and a fall beyond it; the terrain mesh ends
  on the line of each rim, at the crest of its bank (a tile that reaches past a rim is cut along it in `buildTile`: past a rim the function is
  level again 400 m down, and ground drawn there climbs with the ring and is seen through the glass, a field out in space). The tiles reach
  5 km past the circuit, by which the floor is half a kilometre up and tilted by 13 degrees: the near part of the land
  that climbs is real ground, and the sky draws the rest.
- **The sky** (`src/render/orbitalShader.ts`, compiled into the sky dome's second program, `SkyDome.orbitalMaterial`): nothing in it is a picture.
  Every pixel of sky is a ray from the eye, tested against the ring: the floor (a cylinder), the canopy (a second cylinder inside it), the glass
  of the rims (two planes). A ray ends on **the land** of the far floor or leaves through glass into **space**.
  - The land is a few octaves of the shared cloud noise in (metres round the ring, world x), which tiles round the ring (the octaves' periods
    divide the circumference); each octave is read where the finer one pushes it, and only the two fbm channels draw outlines (value noise on a
    lattice shows the lattice until it is warped, and the two worley channels are cells). The texture is read with `textureGrad` and gradients
    worked out from the hit point outside every branch (the angle round the axis has a seam overhead that derivatives must not see). Meadow, forest,
    lakes, towns and cloud; lit by the true sun where that land is in its day (half the ring always is, and a sunset runs along the line between),
    with the ring's own land hiding the sun from land near the far rim first (`ringSun`, the same sum as `orbitalSunSeen`); the sun's glint on its
    lakes; and where it is night the lights of its towns and roads, one to a cell of 90 m where a density says so, never drawn smaller than a
    pixel and melting into an even glow where a pixel holds many (the way the stars are drawn).
  - Space is the stars and the galaxy, turned by the phase of the ring's day, the sun's disc, and the planet: a flattened, banded globe and its
    rings, ray-traced in the plane across the line of sight, the rings' shadow on the globe and the globe's on the rings.
  - The glass is lines with a width in metres, covered by a pixel's footprint: ribs every 240 m and rails every 200 m of height on the rim wall,
    arches and spines on the canopy, and a sheen where glass is seen along its length.
  - The air is the scene's own fog over the metres of air on the ray's way (under the canopy, between the rims: a ray to the land overhead
    crosses the shell twice), plus the thin blue of a short way through it. Land the terrain mesh could have been keeps to the scene's fog
    alone and is lit by the scene's light (`uLocalLight`, `uLocalAmb`), so the mesh and the sky meet without a line; from 4.5 to 15 km round the
    ring the light becomes that land's own hour's.
  - The clouds over the circuit are the sky dome's own layers (`skyShader.ts`), and in this program they keep to the ring's air: a ray that
    goes out through the glass of a rim before it is as high as they float (0.9 to 1.3 km for the cumulus, 1.9 to 2.3 km for the cirrus)
    meets none. The wall 240 m from the Edge shows the stars and the planet; a cloud is seen in front of a rim only where the rim is far.
- **The hours** (`src/render/orbital.ts`): one number, the phase of the ring's day, says where everything is. The sun stands 35 degrees from the
  east end of the axis and rolls round it (up in the north-east, 35 degrees high and due east at noon, down in the south-east); Saturn stands 16
  degrees from the west end, nearly opposite it, and turns about itself as it goes. `orbitalHour(ring, phase)` is the look of any moment as a
  preset the solver understands: the dials (straight lines between eight hours round the clock: the game's six, and the two ends of a night whose
  twilight is short) and the light-casting body. That is the sun while the circuit sees it; near the ends of the day the ring's own land stands in
  front of the sun, and while it is down the light is the lit side of the ring's (north of the zenith in the evening, overhead at midnight, south
  before dawn). One directional light does both: `orbitalLight` goes from +1 to -1 through 0, the light dims to nothing as it changes hands, and
  its direction only jumps there. The sky keeps the colours of the true sun's hour (`TodPreset.skyElDeg`) and its bright side is the true sun's
  (`EnvSolution.skyAz`, which the scene fog reads too). The air is 3.2 times as clear as an ordinary day's (`ORBITAL.clarity`): the land has to be
  seen for tens of kilometres.
- **A day that turns** (`RenderSystemImpl.day`): inside the ring the day turns as the race goes on, a day and a night in five minutes, from the
  hour the race starts at. Thirty-four phases round the clock are solved behind the loading screen (`orbitalKeyPhases`: close together at the ends
  of the day, the six hours and the two hand-overs among them; a sky model takes about 90 ms), in both weathers of a weather that changes.
  Every frame `mixHours` writes the look between two of them into one solution kept for it: numbers and colours blended, the sky between the two
  hours' LUTs (the orbital program reads two, each at its own brightness; their textures are made at load, `SkyDome.warmDay`), and the bodies put
  where they are at that very phase. `applyLook` runs every frame, the cascades are turned in steps of a fifth of a degree (every sixth of a
  second), the environment map is captured again every 2.5 s with its light scaled in between, and the sun visibility map is not made (it is for
  one sun; what it would show here, the land hiding the sun at the ends of the day, is in the light itself). The lamps, the headlights and the
  stars follow the darkness as they do under a storm, `peakDarkness` is 1 from the start so that everything the night needs is built, and
  `renderer.info.programs` does not move through a sunset, a night and a sunrise. `EnvironmentSettings.stillDay` (the dev URL's `day=still`)
  keeps the hour: a still hour is exactly the look the turning day has when it passes it.
- **The built world** (`SceneryDef.habitat`; `src/track/scene/habitat.ts` and `habitatKit`, `habitatRim`, `habitatStalks`, `habitatTown`, `habitatSpan`): the opposite of the megacity, white shapes in sunlight, glass, gardens and a little gold, all of it merged geometry in one lit material and one draw call of small lights, built only when the block is there. The works at the foot of the western rim's glass (a plinth along 4.8 km of the ring's turn each way, a pier under every rib where the sky shader's rib takes over, two galleries opposite the Edge with a meadow in front of each); nine stalks placed by hand (bodies of revolution with garden dishes, collars and halos, 480 m to the 1100 m of the Hyperion stalk, leaning with the ring where the land has begun to climb); seven settlements of domes, shells and terraced pavilions; and the high line, a viaduct from stalk to stalk 190 m over the floor. Their window light follows the darkness. `tests/track-habitat.test.ts` checks the placement headless.
- **The future at the trackside** (`SceneryDef.hover`; `src/track/scene/hover.ts` and `hoverKit`, `hoverTerrace`, `hoverDrones`, `hoverSky`, `hoverBanner`): seven hovering grandstands (a white hull, tiers of spectators that are strips of the hull's own mesh, a canopy, a ring of pale light under each and a pool of it on the ground that is always drawn, black by day, so that it comes up with the dark without a step), camera drones every 150 m and four marshal drones in one instanced draw call, six lanes of traffic in the sky that follow the ring's floor, and the event's name in the air over the back of the grid. The quiet lines of light (the pit wall, the grandstand fence, the wall of the Edge) and the ring over the start line are the neon kit's, with options Xenon Ring sets none of: `NeonDef.stripSpans` (strips on stretches only), a ring's inner colour, the frames' colour, `chunk`.
- **No shader after the start** holds through a whole day: `renderer.info.programs` is 83 on the grid of a twelve-car race started at golden hour and 83 four minutes later, after a sunset, a night and a sunrise.
- **Cost** (High, 1920x1080, that race, in stretches of 30 s): 347 to 536 draw calls and 1.58 to 2.40 M triangles on average per stretch, a frame in 7.0 ms at the median. Brennwald in a night race of twelve, counted the same way: 405 to 651 calls and 2.7 to 4.1 M triangles.
- **The last round but three of the Xeno Cup** (`CALENDAR` in `src/game/championship.ts`): the cup comes to every circuit once, each on the day that is most its own, and its last four rounds are off the ground: this one, from the golden hour, on a clear day with nothing in the forecast (the sky is the round), then Halcyon Ring, Solstice Ring and Alice Ring. A round's hour is the hour its day starts at: a standard race of three laps sees the sunset in its first corners, Saturn in the night, and the sunrise before the flag (`tests/hyperion.test.ts`).

## The great ring and the atoll: Halcyon Ring

Halcyon Ring lies on an Orbital, six thousand years from now: a ring 3.7 million km across, in orbit about its star at a planet's distance,
turning once in twenty-four hours. The radius is the one at which a day's turn weighs 1 g (`g = w^2 r`: the sum that gives Hyperion Ring five
minutes at 22.4 km gives a day at 1.855 million km); the star is outside the ring (a ring about its star would have it at the zenith for ever,
and one this size would stand a million kilometres over its surface); and the ring is tilted to its orbit as the Earth is to its own. The race
is a heritage event as on Hyperion Ring: asphalt, kerbs, armco, today's cars. It is `TrackInfo.orbital` again, with `great: true`, and almost
nothing of what a habitat ring changes applies to it. A circuit that is neither gets the objects, numbers and shader programs it had.

- **The ground is flat**: five kilometres away the floor has risen by seven millimetres. No `TerrainParams.ring`, no curl, no rims in sight (the
  band is 32 000 km wide, the atoll 12 000 km from its nearer edge).
- **The sky is an ordinary sky** (`greatHour`, `GREAT`, `GREAT_PHASE` in `src/render/orbital.ts`): a whole atmosphere under an open sky, so the
  look of an hour is the ground's own preset for that hour, with the sun where the ring's geometry puts it. The geometry is Hyperion's with other
  numbers (the axis along world x, one phase for everything): the sun stands 66.6 degrees from the east end of the axis (90 less the tilt), so it
  rises in the north-north-east, stands due east at noon and sets in the south-south-east, and each hour's phase is the one at which it is as high
  as at that hour on the ground. An hour lasts an hour: the day does not turn during a race (`RenderSystemImpl.day` stays empty, and
  `solveOrbitalHour` answers with the still hour). The air is an island's: 1.6 times as clear as an ordinary day's.
- **The arch** (`src/render/archShader.ts`, compiled into the sky dome's third program, `SkyDome.archMaterial`, `XR_ARCH`): the rest of the ring.
  It leaves the horizon due north, goes over the zenith 3.7 million km away and comes down due south, beyond the air and in front of the stars,
  as a moon is. A ray from the eye meets the floor again at `t = 2 R dy / (dy^2 + dz^2)` (the eye is on the floor, so there is nothing to
  solve, and nothing is subtracted from anything large: single precision is enough at this size), and what it meets is a world seen from space:
  ocean, shelf seas and land from two octaves of the shared noise, cloud masses that drift, the sun's glint on the sea, a few lights on the coasts
  of its night side, and its own air over it as a veil that thickens where it is seen at a slant. That land's hour is its own: `n = (0, cos turn,
  -sin turn)` against the true sun, so half the arch is in its day (the half toward the north in the evening, toward the south in the morning,
  the top of it at midnight), with a warm line between. Our air reddens and dims it toward the horizon, where it is a pillar a few degrees wide;
  overhead it is no wider than the moon.
  - A pixel of sky is some 4000 km of the ring's turn at any height, and a few hundred across the band near the horizon: the weather of a world
    is hairlines at that slant, and drawn as it is it was a column of dashes. So the land is drawn long (four times as far round the ring as
    across it), read at the pixel's longer side (`textureGrad` with an isotropic footprint), and an octave fades out as a pixel comes to hold a
    whole feature of it (`OCT`): only shapes several pixels long are ever drawn.
  - The stars are hidden behind it, the cumulus and the rain deck are in front of it (in the rain there is no arch).
- **The night** is the arch's: `greatArchLight` is the middle of its lit half (45 degrees above the north horizon at sunset, the zenith at
  midnight), and the hour called night is two hours after sunset, when that is sixty degrees up, due north. The light takes the moon's place
  (`TodPreset.moon`, a cool white, half as strong again), the exposure is lower than a moonlit night's and a fifth of the stars are lost: the
  daylight of a world, given back, is several hundred full moons. No moon is drawn.
- **The atoll** (`TerrainParams.ocean`, `src/track/coast.ts`): an island circuit. The land is the ground beside the road, as far as a width keyed
  along the lap on each side of it, so the coast is a distance field of the centreline: baked once into a 16 m grid (a nearest-sample search per
  node, some 50 ms) that the terrain function reads with a bilinear fetch. Noise pulls the coast in and out, never by more than half the land
  there is; the land is capped by the shore's profile (a beach rises 7 %, a cliff 110 %, keyed along the lap); off the coast the bed falls away,
  to five metres on the inside of the circuit (the lagoon) and to twenty-two outside it. Where the widths are 23 m the road is a causeway. Islets
  and stacks stand where the definition puts them. The sea's level is the terrain's `lakeLevel`, so trees and tufts keep out of it as they do out
  of a lake (and off the beach: no grass on the sand, no poplars by this water).
- **The sea** (`buildOcean` in `src/track/scene/water.ts`): one sheet of water at the sea's level, vertex-coloured by the depth of the bed under it
  (turquoise over the sand of the shallows, blue-black off the shelf), cut fine where the colour changes (8 m cells in the shallows near the
  circuit) and coarse where it does not (one quad to a 64 m block of deep water, a few very large ones out past the far plane); a block that is
  all land has none. The lake's material, less of a mirror: from a car the sea is all at a grazing angle, and a mirror there is the colour of the
  horizon from shore to shore.
- **Sand** (`XR_SHORE` in `src/track/scene/terrainMat.ts`): the terrain material's variant for an island paints sand from the bed of the sea to a
  little above the wash, and in the run-offs that are beach (the `sand` surface, used here for the first time); pale and dry up the beach, darker
  where the sea wets it, and the rock of a cliff stays rock.
- **The old wood** (`SceneryDef.giants`; `src/track/scene/giants.ts` and `giantsPlace`, `giantsTree`, `giantsShade`, `giantsMat`,
  `giantsRocks`): 213 trees 88 to 132 m tall on the headland, in rows close behind the barriers of the three Jackdaw bends and in groves
  behind them, merged into two meshes (bark and leaf), the nearer the road the more of each tree is built; one more stands alone on the
  south-west point. Under them ferns, fallen trunks, litter, young conifers (the game's own pines, handed to the tree system) and, after dark
  and out of the rain, fireflies. No meadow grows there: `XR_WOOD` in the terrain material paints the floor of the groves in bark and needles,
  and five tufts of grass in six are left out.
  - Their shade cannot be the cascades' own: those are fitted for casters up to 35 m above the car, and the crowns are a hundred metres up. So
    stand-in casters (a prism for each trunk, a holed slab for each pad of foliage) have every vertex slid down the sun's own ray to 20 m above
    the ground, where they cast the very same shadow from inside every cascade; and the trees themselves, above 14 m, carry a share of the sun
    per vertex (`aSun`), from some twelve thousand probes ray-tested against the other trunks and pads. Both are worked out again when the
    light moves, which on a great ring it does not during a race.
  - The rocks: an arch of rock in the sea north of the cliff (56 m of opening, 75 m tall, grown out of one of the terrain's stacks), placed so
    that from the road before Osprey the arch of the world rises behind it, and boulders at the foot of the cliff.
- **The fleet** (`SceneryDef.fleet`; `src/track/scene/fleet.ts` and `fleetKit`, `fleetBoats`, `fleetPlan`, `fleetShip`, `fleetMirror`): some
  150 boats at anchor in five kinds, one instanced draw call a kind (outrigger canoes, catamarans, sloops, ketches, three-masted ships), in
  lines along the Causeway by what they draw, in the lagoon, off the beach and off the east shore, and eleven under sail on six closed
  courses, trimmed and heeled to the wind. Where a boat lies is worked out from the depth of the water when the scene is built, so a change
  of the coast moves the boats and strands none. Their images in the water are one more draw call of flat sheets (the sea is no mirror, see
  above; not on Low). After dark: riding lights, lanterns in the rigging, lit windows. The great ship is one mesh in the western sky, 2.2 km
  long, its keel 1000 m up, within the camera's far plane from every part of the road: the sun is in the eastern half of this sky all day, so
  what hangs in the west is lit from dawn to dusk.
- **No shader after the start** holds: `renderer.info.programs` is 79 on the grid of a twelve-car race at golden hour and 79 a lap later.
- **Cost** (High, 1920x1080, that race, in stretches of about 20 s round the lap): 268 to 549 draw calls and 1.77 to 2.52 M triangles on average
  per stretch (the most on the grid, the least in the wood, where the giants keep the island's own trees off), a frame in 7.7 ms at the
  median. On Low from the cockpit: 297 calls, 1.39 M triangles. A rainy night that clears: 81 programs at the start and 81 after the sky has opened.
- **The last round but two of the Xeno Cup**: at dawn, on a clear day (`CALENDAR` in `src/game/championship.ts`, `tests/halcyon.test.ts`). At dawn the
  lit half of the arch is the southern one, which stands over Meridian ahead of the grid, and the Causeway is driven toward the rising sun.

## The ring round its star and canyon country: Solstice Ring

Solstice Ring lies on a ring that goes round its star, sixty thousand years from now: 300 million km across, turning once in nine days. The
radius is the one at which a nine-day turn weighs 1 g (`g = w^2 r` a third time: five minutes at 22.4 km, a day at 1.855 million km, nine days
at 150.2 million km, which is the Earth's distance from the Sun and half a part in a hundred more: `SOLSTICE_RADIUS` is computed from the turn).
The star, 18 Scorpii, a twin of the Sun, is at the centre of the ring. The race is a heritage event as on the two rings before it. It is
`TrackInfo.orbital` with `great: true` and `shades` (`RingShades` in `src/core/contracts.ts`), and it is a great ring in everything (a flat
floor, a whole atmosphere, an hour that does not turn during a race) but its sky's light. A circuit that is not on it gets the objects,
numbers and shader programs it had.

- **The sun is at the zenith** (`shadeSun`, `shadeHour`, `SOLAR`, `SHADE_PHASE` in `src/render/orbital.ts`): the axis of the ring is overhead and
  the star is on it, so the sun stands straight up from every place on the floor, at every hour (a third of a degree off, toward the middle
  of the band: the circuit is near the band's eastern edge). Nothing on the ground casts a long shadow by it, and the terrain hides it from
  nowhere: no sun visibility map is made (`RenderSystemImpl.syncSunVis`; the map is built for a sun at a slant, and put the foot of every
  cliff in the cliff's shade).
- **The day is made by shades** (`RingShades`): nine sheets of foil on a circle three tenths of the way out from the star, each a twentieth of
  the way round, standing still on the light they stop while the ring turns under them. Nine shades, nine days to a turn: every place has a
  night in twenty-four hours. One number says where a place is in its day, as on the other rings: the phase, in degrees (0 the foil's edge
  uncovers the middle of the sun, 90 noon, 180 it covers it again, 270 midnight); the land to the north is later in its day, 40 degrees of
  the ring to a day.
- **The evening is the edge of a shade.** A bare edge would dim a white light for a while and put it out: the six hours of the game would be
  one look at six brightnesses. So the foil is edged with film (`SOLAR.evening`, `SOLAR.morning`: a colour, a depth, a width in degrees of
  phase, and what the inner half goes over to): amber into crimson on the side that brings the evening, rose into violet on the side that
  brings the morning. `shadeFilm(phase)` is what a line of sight gets through it; `shadeLight(shades, phase)` is that over the sun's disc (the
  edge of the foil is a straight line across it), which is the light of the hour. The game's sun is drawn three times life size, and so the
  shades are: the phases of the six hours are where the drawn disc is as far behind the drawn film as it should look.
- **A sun seen through a film lights the whole sky that colour** (`TodPreset.sunFilter`, `filteredModel` in `src/render/environment.ts`): the
  sky model of a sun at the zenith is taken, and every radiance in it is multiplied by the film's colour, channel by channel (scattering
  does not mix the colours), so the light, the sky, the haze and the fog are all of the hour. The golden hour is a gold sun straight overhead
  under a sky that has lost its blue; dusk is an ember under a sky gone to plum, with stars; dawn is the same in rose and violet. The disc
  itself is given to the sky dome unfiltered, and the dome draws it through the shade pixel by pixel. The exposures of the hours are the
  ring's own (`SHADE_DIALS`): a light that falls straight on the ground lights it three times as well as a low sun of the same strength.
- **The ground gives back red** (`SOLAR.ground` for the solver's ground albedo, and a stronger hemisphere fill): the shade of a canyon is lit
  by its other wall.
- **The sky dome has a fourth program** (`XR_SHADES` with `XR_ARCH`, `SkyDome.shadeMaterial`, the parts of `src/render/archShader.ts` under
  that define): the arch of a great ring, lit another way. A place on it is in its day when it is not under a shade (`shadeLand`), so the arch
  is in stripes, a day and a night for each shade, with the film's two colours at the ends of every stripe of day. The shades are drawn
  where a ray meets their circle (`shadesOver`: a ray and a circle in the plane of the ring, twice): the one over the sun at night, a blade
  across its disc at dusk and dawn, the others in a line each side of the zenith, in front of the thread of the arch; their undersides
  carry the land's light, as the dark of the moon has the Earth's. And the band has a wall at each edge, a thousand kilometres high
  (`RingShades.wall`): a ray that would come down beyond an edge has gone through the wall's plane on the way, and is the wall if it is no
  higher than the wall there (the height over the floor is written so that two lengths of a hundred million kilometres are never
  subtracted). The near one stands ten degrees up the eastern sky, pale rock with a level top.
- **At night the arch is the light** (`SOLAR.archLight`, `archLean`): the stripes of it that are in their day, on both sides; the nearer one is
  to the south, where the evening has gone, and low, so the one directional light leans twenty degrees south of the zenith. The hour called
  night is three hours after the sun went out (`SOLAR.nightPhase`): the last of the sunset is still at the foot of the southern stripe.
- **Canyon country** (`TerrainParams.canyon`, `CanyonDef`, `src/track/canyon.ts`): the land is flat-topped rock (the terrain's own base and
  hills), and wherever the road runs lower than the land it runs in a canyon of its own. The canyon is a field of the road, as the coast of
  an island circuit is: a floor beside the road as wide as a width keyed along the lap on each side, then a wall of cliffs and benches
  (`CanyonDef.steps`, `canyonWall`) up to the land, which caps the terrain (`min`). The floor is the union of what every sample of the road
  keeps clear (the least of distance less width, not the nearest sample's: a slot that runs out into a bowl would otherwise have a step
  along the line between them), baked into a 16 m grid with the road's elevation and the wall's sheerness. Where the road is in a tunnel
  those samples are left out, from 8 m before each portal, and the rock closes over the road. The wall's line wanders outward only, in
  alcoves. `CanyonDef.scarp` is the edge of the land (a line, the same wall going down to a plain), `stacks` the buttes.
- **A cliff must keep off the road's own strips of ground.** The road's mesh carries the ground out to the barrier, the cross-fade and five
  metres more, with normals and a density made for verges; a cliff standing in it is drawn black. So every keyed floor width is at least the
  barrier's distance plus that (the cross-fade is 1.5 m here), `tests/solstice.test.ts` walks the lap for it, and
  `CANYON=solstice npx vitest run tests/probes/canyon-probe.test.ts` lists the places while a layout is being changed.
- **The ground's look** (`XR_MESA` in `src/track/scene/terrainMat.ts`): no meadow. Sandstone in level beds whose colour is a function of
  height (a column of the noise is a stack of beds: the same bed at the same height on every wall of the land), read from the side on a
  steep face (the map from above is stretched there), with the dark streaks water leaves down a cliff, and the beds standing out as ledges
  (the face's normal is tipped by the slope of the beds' profile: lit on top, dark beneath, under a light that falls straight down); sand
  on the flats, pale slickrock where the rock comes through. The height field is finer near the road (`cellsFor` in `terrainTiles.ts`:
  3.2 m cells in place of 4.6), since its cliffs are steps of it. No grass tufts; trees keep below `VegetationDef.maxY`, where the water is.
- **The rock a height field cannot make** (`SceneryDef.mesa`, `src/track/scene/mesa*.ts`, `src/track/defs/solsticeMesa.ts`,
  `tests/track-mesa.test.ts`): the Gnomon, a needle 88 m tall at the centre of the hairpin (a gnomon that casts no shadow by day; at night,
  in the light of the arch, a spike thirty metres long to the north); an arch over the road where the Narrows open into the Amphitheatre,
  18 m clear over the asphalt; fallen stone at the feet of the walls and standing stone on the flats (hoodoos, fins, balanced rocks, three
  of them at the brink beyond Lauds, ahead of the grid); and the two mouths of the tunnel, which are holes in the cliff and not portals of
  concrete (`TunnelDef.rockMouths`). All of it is the stone of the walls: the terrain's wall and slickrock GLSL is shared
  (`MESA_WALL_GLSL`, `MESA_SLICK_GLSL` in `terrainMat.ts`), so a bed runs through a needle at the height it has in the cliff behind it,
  and a fallen stone keeps the colour of the bed it fell from. The shade of its ledges is baked per vertex (the share of the zenith's light
  that gets past the rock above), and what casts is one stand-in mesh that draws nothing, slid down the light's ray, as the giants of
  Halcyon Ring cast. Ten draw calls and 105 000 triangles at High; three programs, built before the start.
- **What lives there** (`SceneryDef.oasis`, `src/track/scene/oasis*.ts`, `src/track/defs/solsticeOasis.ts`, `tests/track-oasis.test.ts`). The
  jackdaws: sixty at High, each with a ledge of its own found in the ground itself (the lip of a bench or of the rim, 19 m or more over the
  road, open air in front). Every sortie is flown once when the scene is built, by a small bird that steers, and kept as a curve of 128
  points; the vertex shader does the rest (the bank from the curve, beats and glides, a tumble now and then, wings folded on the ledge), in
  one instanced draw call. A roster on the CPU says who is out: half of them by day, most toward dusk, when every sortie goes to one
  gathering over the bowl, none at night or in the rain; never lower than 12 m over the road. Vigil's vault: `TunnelDef.dark` and a
  lining that is the old Earth's sky, right ascension along the tunnel from 18 h at the entry (where the Sun stands at the winter
  solstice) once round to the other mouth, twenty-five figures in their true shapes, four thousand field stars, the Milky Way twice,
  and a glow along the foot of both walls that shows the road, its brightness fitted to each hour's exposure. The shade: saddle sails on
  masts over the open stands, awnings and parasols in the paddock and on the first bench behind the hairpin's stand; the cloth is lit
  through from above in the hour's colour, casts into the cascades and darkens when wet. The scrub: sage, grass and yucca on level canyon
  floor, reeds at the pool, merged per 400 m of lap and faded out by 150 m. Four programs, 83 000 triangles in all at High.
- **No shader after the start** holds: `renderer.info.programs` is 78 on the grid of a twelve-car race at golden hour and 78 a lap later.
- **Cost** (High, 1920x1080, that race, in stretches of about 20 s round the lap): 290 to 437 draw calls and 1.63 to 1.91 M triangles on average
  per stretch, a frame in 7.7 ms at the median.
- **The last round but one of the Xeno Cup**: at dusk, on a clear day (`CALENDAR` in `src/game/championship.ts`, `tests/solstice.test.ts`): the foil's
  edge is across the sun, an ember of what noon has, under a sky gone to plum, and the floodlights are on. It is the
  last light of the season: the round after it is a night.
- **The warm-up frame and far trees** (`src/render/casters.ts`): the grid stands on bare rock, and the nearest tree is in the canyon. A block of
  trees casts and is shown only while the camera is near, so the hidden warm-up frame never met its depth program, and it was built in the
  race when the first car reached the Narrows. Such a block is marked (`userData.xrNearCaster`), its kind is taken though it is hidden, and
  it is shown for that frame with the depth material of its own.

## The looking-glass: a lap the right way round, a lap the other

A circuit with a looking-glass (`TrackInfo.alice`, an `AliceGlass`: how far before the line it stands, the radius of the disc, the height of
its middle) has a mirror standing across the road. A car goes through it once a lap, and its driver comes out the other way round: the
picture, the stick, the map and the ears are turned over, left for right, until the next time through puts them right. So the lap learned
going right is driven going left, and a race has an even number of laps. A circuit without one gets the objects, numbers, passes and
shader programs it had.

- **Nothing on the track knows.** The physics, the collisions, the AI, the racing line, lap times and ghosts are those of the one track that
  is built. What is turned over belongs to whoever has been through: a view (`ViewHand`, one per seat), and how each car is drawn.
- **The arithmetic** (`src/core/alice.ts`, pure): `glassPlane` stands the disc on the track; `glassCrossing` says whether a car's step from
  one frame to the next took it through (+1) or back out (-1), by the glass itself and not by the distance along the lap, so that the count
  changes on the very frame the car passes behind it. `RaceSession` keeps the count (`EntrantProgress.through`); odd is the other way
  round. A step longer than 60 m is a car that was put somewhere, and counts for nothing.
- **Which way round a view is** (`Game.turnView`): as its car, unless the straight line from the camera to the car goes through the disc
  (`throughGlass`): then the car has gone through and the camera behind it has not, and what the camera sees is still this side. A camera that
  rides on the car (cockpit, hood, bumper) turns over with it, when the camera goes through (`turnCars`). Either way the picture turns on the
  frame the camera passes the glass. A car on the centreline stays there; one two metres to the right of it comes out two metres to the
  left, and a blink of silver (`FinalEffect.silver`, `SILVER_TAU`) covers the road changing sides. A TV camera does not look for its car
  through the glass (`CameraRig.setGlass`), so the director cuts to one on the far side.
- **The picture** (`letFlip` in `renderSystem.ts`): the last full-screen pass of the chain draws its triangle mirrored on the canvas
  (`gl_Position.x` times a uniform). What the pass reads comes from the triangle's own uv, so nothing before it knows: the bloom, the blur, the
  anti-aliasing and the wet road's reflections are worked out on the track as it is. No pass is added. The vertex shader is the
  `postprocessing` library's, patched by its text (`FLIP_FROM`): if a new version of the library changes it, the console says so and the
  picture stays as it is. In a split screen the uniform is set before each view. The HUD strip of the hood and bumper views is drawn over the
  picture afterwards and is turned over by its own uniform.
- **The stick and the look** (`handed` in `Game`): the steering goes into the steering filter the way round the track has it, so the
  filter's help with a slide still helps; the menus, which read the same input, are not touched. A dev autopilot drives the track and needs
  nothing. `CameraRig.turnOver` keeps a held look, and the driver's head, where they are on the screen.
- **The HUD** is told everything as the driver sees it (`buildHud`: steering, lateral g, the order of the tyres; `updateSpotter`), and
  `HudState.mirrored` turns the minimap over. Nothing with writing on it is turned over.
- **The ears** (`ListenerState.mirrored`, `transplant` in `src/audio/spatial.ts`): a car's sound is put on the other side of the median plane of
  whoever hears it, as far ahead and as far off. In a split screen each seat has its own.
- **The cars** (`CarVisual.setMirrored`): a car that has been through an odd number of times is scaled by -1 across, whoever looks at it.
  Shown to its own driver, turned over twice, it is the car it always was: the wheel on the same side, the display to be read, the
  same number on the door. To a driver on the other hand (one it has lapped, or been lapped by) its number is backwards. The state it is given
  stays the track's, so the wheels are taken from the other side of it. The damage record is the car's own (`turnOverEvent`: a hit on the
  track's left is on the right flank of a car that is the other way round), and `MechLink` hands it to the physics the way round the track has
  it (`turnOverEffects`), so that a car pulls to the side of its bent wheel on every lap. The cockpit's mirrors read a mirrored mesh
  (`quadFromMatrix`), and the windscreen's wiper is drawn the other way round before the picture is turned over.
- **The glass** (`src/render/aliceGlass.ts`, `aliceView.ts`): a mirror like the car's own (`mirrorMath.ts`), drawn after its view with that view's
  shadow maps, for the next frame. What is drawn is the part of the disc in the picture (`glassWindow`), as through a window: from afar a
  narrow view of a few pixels, close by never more than a screenful. Every frame within 140 m on the road toward it, every second or
  third from further off or from beside the road (`glassRate`), and none from beyond a kilometre or at a slant (`glassLive`), nor in the
  car's own mirrors: there it is a plain sky. From the cockpit the player's car is shown whole in it. It is opaque, which is what makes the
  crossing work: a car that has gone through is behind it, and nobody sees it turn over. Close to the eye it goes over to silver. The hoop
  round it is a plain ring of metal, `HOOP`.
- **The laps** (`lapStep`, `fitLaps`): the setup's stepper goes in twos from two, the championship and `?laps=` round up to an even number.
  A driver classified a lap down has gone through an odd number of times and goes home the other way round: the results print the
  name mirrored (`RaceResultEntry.mirrored`).
- **The last round of the Xeno Cup** is at Alice Ring, on a clear night with nothing in the forecast (`CALENDAR` in `src/game/championship.ts`,
  `tests/alice-ring.test.ts`): 2, 4 or 8 laps, so that at the standard length it is driven twice each way round. A season that began in a
  golden hour ends with home in the sky.
- **The replay** has one more bit in each car's flags, and between two frames either side of the glass a car turns over where it goes
  through (`ReplayPlayer.mirrored`).
- **Where to stand it**: at least 280 m before the line (a time trial rolls out 250 m before it), on a stretch that is straight, level and
  unbanked for a couple of hundred metres before it, with the same width and barriers on both sides. The disc is wider than the road at the
  ground, and what stands across its plane is cut by it.
- **No shader after the start** holds over a lap and a half with every camera in turn, on Aurelia with a glass on it: `renderer.info.programs` is 71 on the
  grid of a twelve-car race at golden hour and 71 at the end, 73 and 73 in a night race whose rain clears, 70 and 70 in a split screen.
- **Cost** (High, 1920x1080, twelve cars at golden hour, Aurelia with a glass on it, the same approach with the reflection drawn and not; GPU at the
  median): in the chase view 7.0 ms a frame becomes 7.6 from 230 m before the glass, 7.8 from 80 m and 8.2 in the last 30 m; from the cockpit, with
  its mirrors, 8.2 becomes 10.3 at the most; in a split screen, where the two views draw theirs in turn, 9.6 to 9.9 becomes 10.8 to 11.1. 180 to 280 draw
  calls and 0.7 to 1.2 M triangles more, and 1.7 to 2 ms of CPU for a pass. Past the glass and round the rest of the lap, nothing.
- **Development**: `?alice=300` stands a glass (45 m, its middle 30 m up) that far before the line of any circuit that has none;
  `?aliceflip=0` leaves everybody the right way round. `tests/alice.test.ts`.

## The country beyond the glass: Alice Ring

Alice Ring lies on the planet of a lone star thrown out of the galaxy long ago, six hundred thousand light years from home and six hundred
thousand years from now. The three rings before it were worlds, each ten times further ahead and far greater than the last; the last ring
of all is a hoop ninety metres across with a looking-glass in it, standing over the start straight (`TrackInfo.alice`: the section above
says what it does to whoever drives through it). Light takes as long to cross that distance as the place is far ahead in time, so the
galaxy in its sky is ours as it is on the evening the game is played. The land is the chessboard country of *Through the Looking-Glass*,
a lap is the book's twelve chapters in their order (the glass, ten chapters in twelve corners, the line), and the race is a heritage event as on the rings before it. A circuit
that is not this one gets the objects, numbers and shader programs it had.

- **The lap** (`src/track/defs/alice.ts`): clockwise, 5.11 km, twelve corners, twenty metres of relief. The start straight is 1.18 km: a
  car comes out of the wood at Waking, drives 350 m at itself in the glass, goes through, and has 300 m to the line and 530 m more to Lily.
  The road is dead level from 230 m before the glass to 380 m beyond it, and unbanked and as wide on both sides under it, which is what a
  glass asks for. Authored with the turtle layout and then turned by 185 degrees (`TURN`), which is the one choice of the layout that is
  not about driving: the start straight runs away from azimuth 275 (`ALICE_ASTERN`), between the golden hour's sun (262) and dusk's (285),
  so the sun goes down in the glass, a little to one side of the road's own image, and after dark the galaxy stands there.
- **The board** (`TerrainParams.board`, a `BoardDef`; `ALICE_BOARD`): two unit vectors at right angles, an origin and the side of a square;
  a place is on a white square where its file and its rank add up to an even number. It was laid on the road, not the road on it: the Red
  Queen straight runs along the line v = 0 (the board is turned to her heading), the leg after the Knight is parallel to her 790.6 m away,
  so a square is a quarter of that (197.64 m) and that leg is the line v = 4 squares, and `u0` puts a line between two files under the leg
  before the Knight. So the Knight's corner is a corner of the board, and his move (two squares along, one across) is the run from Unicorn
  into the corner and the leg from it to Queen. A brook runs along every line between two ranks and a hedge along every line between two
  files, as in the book (`SceneryDef.country`); the Red Queen has her brook beside her all the way down, on the side the sun sets on, and at Gnat the road goes over a beck.
- **The squares** (`XR_BOARD` in `src/track/scene/terrainMat.ts`): the meadow is sown in squares, white clover and crimson clover turn
  about, with a headland of plain grass a few metres wide along every line. The two crops are for two kinds of people: a body that has been
  through the glass once cannot live on ordinary food, and some who came through stayed. Near the eye a field is leaves and flower heads
  (the meadow texture's own grain says where a head stands); the contrast of that goes down with the distance, so that where a head is
  smaller than a pixel the field is the mean of its heads and leaves, and nothing shimmers or steps (a threshold on a fine noise drew
  a lattice at forty metres). The drills run across the white squares and along the red ones, six metres apart, as far as they can be told
  apart. The mown verge beside the road stays a verge, and rock, earth and gravel stay what they are. `LOOKS.alice` has no forest on its
  far hills: the board runs to the horizon.
- **The downs** (`TerrainParams.mountains`): from the cockpit a flat board is a few thin stripes, however large. So the land rises
  beyond the circuit, 330 m in three kilometres, and the board goes up its flanks: a square on a hillside faces the eye, and from every
  part of the lap the horizon is a chequered cloth. Humpty's crest is the highest place of the lap (28.7 m) and the lake inside Wool the
  lowest (the water at 6.4 m).
- **The sky** (`TrackInfo.home`, a `HomeGalaxy`; `EnvironmentSettings.home`, set by the game from the track; `HOME` and `homeHour` in
  `src/render/environment.ts`): by day an ordinary sky under an ordinary sun, the game's six hours as they are. After dark there is no star
  in it (`EnvSolution.stars` is 0 at every hour) and no moon (`moonVis` 0): a star thrown out of the galaxy has none for company. There is
  the galaxy (`EnvSolution.home`: how much of it shows, twice as early as stars would, so it is the first thing in the dusk and the only
  one; nothing of it under a rain deck).
- **Home** (`homeGalaxy` in `src/render/skyShader.ts`, compiled into the sky dome's fifth program, `SkyDome.homeMaterial`, `XR_HOME`):
  the Milky Way face on. A disc of 100 000 light years at 600 000 is 9.5 degrees wide; it is drawn at 17, as this game draws its suns
  and its moons larger than they are. On the tangent plane of where it stands: a bulge and a bar of old yellow stars (the bar a quarter
  as long as the disc is wide, twenty degrees off the axis), two great arms and two lesser ones on a logarithmic spiral with a pitch of
  sixteen degrees, pulled about by the shared noise (more the further out: no arm is as tidy as its equation), blue where stars are
  being made and knotted with them, a little pink in the knots, dust along the inner edge of every arm, and a halo that is hardly
  there. The air dims it toward the horizon as it would a star; the clouds are in front of it. `winding` says which way the arms go; for
  whoever has been through the glass it is the other way, with everything else.
- **The night's light is the galaxy's** (`homeHour`): the light-casting body of the night stands where the galaxy does (sixteen degrees
  up, straight astern of the start straight), not where the game's moon would, and it is nearly white and a little warm (`HOME.colour`:
  the light of all the stars of a galaxy together, where moonlight reads blue). So after dark every shadow on the circuit points away
  from home. This is the one large lie of the place, and it is told on purpose: the whole galaxy at that distance is as bright as one
  bright star, a full moon is a hundred and eighty thousand times that, and the picture is exposed for it as a camera would be, the
  ground lit to match. The floodlights do the real work. The sun visibility map is made for that light as for a low sun, and the far
  downs are not high enough to hide it from the road.
- **The glass and the sky** are placed for each other: at the golden hour the sun stands in the glass thirteen degrees to one side, at
  dusk its glow is in the middle of it, and at night the middle of the galaxy is in it from about 250 m out and the whole of it from 160 m (the
  top of the disc is 75 m above the road, the galaxy's upper edge 24 degrees up).
- **The Twine** (`SceneryDef.twine`, a `TwineDef`; `src/track/defs/aliceTwine.ts`; `src/track/scene/twine.ts` and `twinePlace`, `twineTree`,
  `twineShade`, `twineMat`; `tests/track-twine.test.ts`): the wood the road goes through from fifty metres after the Knight to the end of
  Waking. Every tree in it is two trunks, a white and a red, wound round each other 84 to 116 m into the air: 136 of them at High, and 42
  saplings, in a box with round corners laid in the board's frame, whose near side is the line between the fourth file and the fifth. It is
  built after the country and keeps three metres more than that asks off whatever stands there: the brook beside the leg after the Knight
  runs in under its first trees with its banks open.
  - **Its hand is the bindweed's**: a right-handed screw (`HAND`), the stroke of a Z, so that whichever way one looks the trunk in front
    climbs from the lower left to the upper right. Through the glass every tree is wound as honeysuckle winds. What else turns there turns
    with it: the grain of the bark, the limbs' sweep, the pinwheel of the flowers, the snails' shells, and the six arches over the road (a
    limb from each trunk of two trees that face each other, wound together): a screw reads the same from both its ends, so an arch says
    which side of the glass one is on while it is still straight ahead. The trunks' axes stand 1.62 radii from the tree's (`COIL`): there is
    light between them twice in every turn, and a turn is some 26 m, so half of one is in a driver's sight beside the road; a sapling has
    two or three.
  - **The light** is the scheme of Halcyon Ring's old wood (above), with the spiral in it. A ray to the sun is tested against the two trunks
    where they are at each height, not against a cylinder, so it goes through the openings and one trunk shades the other; the stand-ins
    that cast into the cascades are ribbons along the trunks, turned broadside to the sun whenever it moves and then slid down its ray
    (`slideToSun`), and two pads of leaves in five, cut to a ragged round. The sun is a disc, so the higher over the ground a caster is the
    thinner it is made (`umbra`): under a low sun the crowns would else lay hard black bars on the start straight, half a mile away. The
    crowns do not ask the shadow maps at all (nothing those hold is over them), which is why they are a mesh apart from what is low. Broad
    leaves let the light through: they are brighter from their dark side. The beams are cards along the sun's ray, put where a ray from the
    ground gets out and its neighbours to either side do not: fewer and fainter the lower the sun, since one then looks through all of them
    at once.
  - **The TV cameras** keep only their own corner clear of trunks there (`cameraViews`: 84 m before to 66 m past), not the 450 m of road
    that trees at large keep out of (`Ctx.viewReserved`): three corners with a camera outside each would have left the inside of all three
    bare. Beyond that the director is told where the trunks are (`TrackScene.tvCameras[].occluders`, as in a town).
  - **What lives in it**: bluebells (a carpet of cards on the ground and clumps standing in it), ferns, great snails on the trunks beside
    the road, and white bindweed climbing every red trunk within 78 m, whose flowers open at dusk with a light of their own that falls on
    the bark: at night the spirals are drawn in points of light. Pollen in the sun by day, glow-worms after dark. The floor is the terrain's
    `XR_WOOD`, its discs `TwineDef.floor`, its colour `uWoodTint`.
  - **Cost** (High): 199 000 triangles, the stand-ins among them (some 254 000 drawn, since those go into three cascades), nine draw calls,
    five materials; 129 000 on Low. Where the looking-glass draws the scene a second time the wood is in that too (320 000 to 350 000 in
    all). A move of the sun costs some 0.1 to 0.3 s, at the start only.

- **No shader after the start** holds with all of it standing (the glass, the country, the wood): `renderer.info.programs` is 82 on the
  grid of a twelve-car race at dusk, 82 a lap later, after the first time through the glass, and 82 at the end of the second lap.
- **Cost** (High, 1920x1080, that race, in stretches round the lap): 165 to 537 draw calls and 0.77 to 2.51 M triangles on average per
  stretch (the most in the wood, the least through the Tweedles, 0.9 M on the run at the glass), a frame in 7.7 ms at the median in every
  stretch, 119 to 122 frames a second.

## What the farmers put on the board: Alice Ring

What the farmers of Alice Ring put on their board (`SceneryDef.country`, `src/track/scene/country*.ts`, `src/track/defs/aliceCountry.ts`,
`tests/track-country.test.ts`). A place is given as [file, rank] on the board; where a thing stands on the ground, and what is free, is
worked out when the scene is built (`countryPlan.ts`: no three.js in it, and the tests read the same plan), so a change of the land moves
what stands on it and no height is written down anywhere.

- **One rule for the hand of everything**: on the first lap things go with the clock and climb to the right. The mills turn clockwise and
  their stairs are right-handed screws, the bales are rolled outward with the clock, the clipped knights look to the driver's right, the
  clock is an ordinary clock, the poem is in mirror writing. In the glass every one of them is the other way about.
- **The mills** (`countryMill.ts`): thirteen, 49 m to the tip of a sail, never nearer a barrier than their height and half again
  (`MILL_CLEAR`). A rotor seen from behind goes the other way, which would make a liar of it on both laps: so there is no common wind, and
  each mill is turned to the stretch of road it is looked at from (`watchers`, `planMills`: the weighted sum of the ways to everyone who
  has it within 35 degrees of straight ahead). One stands dead ahead of the grid. The sails are one instanced mesh, turned on the CPU
  (thirteen matrices a frame); a band of the other colour along the leading edge says which way it goes, and so does the parapet of the stair,
  a stripe that slants one way from wherever it is seen. After dark lamps stand up the stair and along the sails.
- **The hedges** (`countryHedge.ts`) on every file and **the brooks** (`countryBrook.ts`) on every rank run 1.5 km out from the road and are
  thinned with the distance (3 m to 42 m a step). A line stops at the road's own ground, the lake, a farm, and the ground named in
  `keep` (the wood). Where the road lies on a brook's line the brook is moved over beside it (`brooks.beside`): along the Red Queen it lies on
  the right, the side the sun goes down on. A hedge that stops at the road ends in a clipped piece, a chess knight or a corkscrew; a brook that
  does ends in a head of stone with an arch. Gnat goes over a beck (`brooks.becks`) between two parapets. The water is the lake's program.
- **The farms** (`countryFarm.ts`) are one drawing, built as drawn on white squares and as its mirror image, in red, on red ones: `Frame` in
  `countryKit.ts` has a mirror. The first two face each other across the Red Queen and are each other's reflection in her.
- **What is written** (`countryPrint.ts`): one 2048 px atlas and one mesh for the poem, the four dials, the finger-post and the faces of the
  bales. The clock's hands are drawn in the fragment shader from the driver's own time of day.
- **Trees** (poplars and willows by the water, standard oaks in the hedges, an orchard behind each farm) are handed to the tree system
  (`ctx.extraTrees`): no draw call of their own.
- **No shader after the start** holds: `renderer.info.programs` is 76 on the grid of a twelve-car race at dusk and 76 a lap later. Three of them
  are the country's (`xr-country-v1` plain and instanced, `xr-country-print-v1`); the brooks run on the lake's program.
- **Cost** (High, 1920x1080, that race): ten meshes, about 165 000 triangles in all; switching the block off at five places of the lap takes away
  5 to 16 draw calls and 100 000 to 200 000 triangles, the sun's cascades included, and 0 to 0.7 ms of a frame.


## The Mammoth: all-wheel drive and the all-terrain tyre

`CARS[4]`, class `SUV`: 2.45 t, 710 hp, 8 speeds, 4x4 on 315/55R20 all-terrain tyres. It is the one car with all-wheel drive and with an all-terrain tyre, and the numbers
it is held to are in `tests/mammoth.test.ts` (the table in `tests/probes/mammoth-probe.test.ts`). The other four cars are bit for bit what they were: `tests/probes/four-cars.test.ts`
(`FOURCARS=record|compare`) drives them through open-loop drives on every surface, AI laps and packs and writes the whole state, and the two files must be equal.

- **Drivetrain** (`Vehicle.solveDrivetrain`): the gearbox output is divided `frontSplit : 1 - frontSplit` between the axles (a planetary centre) and the centre differential (open, a
  clutch pack with preload and power/coast lock, or locked) moves torque between the axles until their *output shafts* turn alike. The shafts are the axles' mean wheel speeds times a
  ratio that makes them equal when the car rolls (`centerRatioF/R`: the tyre radii; both exactly 1 for equal tyres), so unequal tyres do not wind a locked centre up. The handbrake lets the centre go
  (it acts on the rear wheels only). The front axle has its own differential (`frontDiff`, open) and the rear one `diff`. Traction control watches every driven wheel.
- **The all-terrain tyre** (`TireSpec.offroad`, `src/physics/surfaces.ts`): each wheel holds the table of surfaces its tyre meets (`tireSurfaces`): `SURFACES` itself, the same object, for a road
  tyre, and for an all-terrain one a table in which grass, dirt, gravel, sand and deep snow give back a share of the grip a road tyre loses (`grip + (1 - grip) K`, `OFFROAD_GAIN`), grass
  and dirt are less treacherous wet, and gravel, sand and deep snow cost a third less rolling and ploughing drag (it floats). Asphalt, kerb, concrete, packed snow and ice are the same for every tyre,
  so its price on the road is its lower `mu`. On a winter circuit the studded tyre keeps the trait (`compound.ts`): it acts on the deep snow beside the road and nowhere else.
- **Heat** (`TireSpec.heatScale`): the tread warms by the work of the tyre divided by its thermal size; the Mammoth's tyres, twice the rubber under twice the force, run at 70 C like a sports car's.
- **The AI** (`src/ai`): the throttle governor watches every driven wheel (`frontDriven`/`rearDriven`); the share of its weight an AWD car can put to work is `awdTractionShare`
  (`src/physics/traction.ts`: the front split, the weight distribution, the height of the centre of gravity and how far the centre differential can move the drive; 1 for the Mammoth's clutch pack);
  the speed profile and the driver read the grip of the ground from the car's own table (`carSurfaces`, `carLineGrip`), the per-track caches (`lineSurfaces`, the edge hazards) staying the track's.
- **Rolling over**: a wall, a snowbank and loose ground do not tip it in this model (the tyres hold 1.05 g, a rollover takes 1.2; `tests/probes/rollover-probe.test.ts`), and a hard flick lifts an inner wheel
  for a moment (the suspension leans 5 degrees at the limit). No automatic reset is needed.

## The racing slick: the LMP-X on loose ground

The LMP-X and the Volta run on racing slicks (`TireSpec.slick`): smooth, soft rubber with no tread, the stickiest tyre in the game on asphalt, kerb and concrete and the weakest on anything else; the Dieci's grooved dry tyres carry the trait too, their four grooves no tread for loose ground. It is the other end of
the scale from the Mammoth's all-terrain tyre, and the numbers it is held to are in `tests/slicks.test.ts` (the tables in `tests/probes/slick-probe.test.ts`).

- **One scale** (`treadOf`, `src/physics/surfaces.ts`): a tyre's place between the slick (-1) and the all-terrain tyre (+1) is `offroad` - `slick`; a road tyre is 0, and so is a tyre with both traits. `tireSurfaces`
  works one table out per value (`SURFACES` itself at 0, so every road tyre is untouched to the bit), `carSurfaces` gives a car the table of its worse axle, and everything that reads the grip of the ground per
  car reads that table: the wheels (so the ESC's yaw limit too), the AI's speed profile (`ProfileJob`) and its driver (`carLineGrip`, `surfGrip`), the driving line and the braking assist (`DrivingGuide`). The per-track
  caches keep their meaning: the edge hazards ask which ground beside the road is slippery in the wet (kerb, grass, gravel, sand: yes; tarmac and concrete: no), and a slick answers as a road tyre does.
- **The table** (`SLICK_LOSS`): a slick grips by adhesion on a clean, hard road, and that is all of its lead (a peak mu of 1.6-1.9 on dry asphalt against a road tyre's 1.0-1.1). Loose ground has nothing for that
  to work on and the slick no tread to key into it: the real peak figures, a road tyre against a slick, are 0.45 / 0.30 on dry grass, 0.25 / 0.10 on wet grass, 0.60 / 0.40 on dry dirt, 0.50 / 0.30 on gravel and
  0.40 / 0.30 on dry sand, 0.6-0.75 of a road tyre's where it has 1.5 times on asphalt. The model's shares are of the tyre's own asphalt grip and the LMP-X's mu is 1.4-1.6 times a road tyre's, which is 0.45 of the
  table's grip, and the downforce that presses a slick into soft ground gives less back than the model credits it, so grass, dirt and gravel keep **0.40**, sand 0.42, deep snow 0.45. Wet turf and wet dirt keep 0.7
  of their wet factor (a smooth tyre aquaplanes on turf), gravel and sand drain and keep theirs, and a wide smooth tyre digs in: rolling x1.2 and ploughing x1.3 in gravel, x1.15 and x1.25 in sand, x1.1 in turf and dirt.
  Asphalt, kerb, concrete, packed snow and ice are the very same objects in every table, so on a road the LMP-X is bit for bit what it was.
  The Volta's slicks (a mu of 1.75, 1.5-1.75 times a road tyre's) and the Dieci's grooved tyres (1.65) carry the same trait, so the same table, whose shares
  are of each tyre's own grip; the figures below are the LMP-X's. On dry grass the Volta holds 0.44 / 0.48 g at 60 / 120 km/h and the Dieci 0.44 / 0.47, on
  gravel 0.35 / 0.30 and 0.34 / 0.29, against the LMP-X's 0.40 / 0.43 and 0.29 / 0.25 (`SLICK=grip SURFACE=asphalt,grass,dirt,gravel CAR=dieci,volta,lmp-x,vanta-gt
  npx vitest run tests/probes/slick-probe.test.ts`).
- **Winter**: `winterTire` drops the trait (the studded tyre has a tread of its own; the Mammoth's all-terrain trait is kept), so Isvik is unchanged for every car.
- **What it comes to** on a flat plane (lateral g held at 60 / 120 km/h; the stop from 60 / 120 km/h with ABS; the LMP-X before the rule in brackets): dry grass 0.40 / 0.43 g (0.92 / 1.17) against the road cars' 0.55-0.63 and the
  Mammoth's 0.71-0.74, and 31 / 106 m (13 / 46) against 20-22 / 76-86; wet grass 0.18 / 0.15 g (0.55 / 0.65) against 0.36-0.38, and 63 / 204 m against 33 / 124-128; gravel 0.29 / 0.25 g (0.95 / 1.17) against 0.52-0.62.
  The order Mammoth > road cars > LMP-X holds on every loose surface, dry and wet, in lateral g and in the stop. It is beached, not stuck, on turf, dirt and gravel (20 km/h from a standstill in 2-8 s), and bogged down in sand, where a
  road car is nearly too. The AI keeps its racecraft: in a pack at Brennwald the LMP-X has a wheel on loose ground for a fifth of the lap, yet its solo laps change by under half a percent (no reset, no hit), and in 48 races
  of twelve on Aurelia, Kuroyama and Brennwald, dry and wet, no car hit a wall or needed a reset, with the slicks as without them.

## The Volta: active aero, an electric nitro and an open cockpit

`CARS[5]`, class `Formula`, body style `'formula'`: a 2026-rules single-seater of 800 kg, 565 hp from a 1.6 L turbo V6 alone (380 Nm from 8000 to
10,500 rpm, 564.5 hp at 12,000), 8 speeds and rear drive, on slicks (280/45R18 front, 375/35R18 rear). It is the one car with active aero and with an
electric nitro, and the first with an open cockpit (the Dieci has the other), and the numbers it is held to are in `tests/volta.test.ts` (`MAMMOTH=all CAR=volta,lmp-x npx vitest run
tests/probes/mammoth-probe.test.ts` prints the table; `tests/physics.test.ts` holds the class to a stop from 100 km/h over 17.5 m and a skidpad under 2.75 g, 2.5 before the Dieci),
its look in `tests/carvis-formula.test.ts` and its voice in `tests/audio-volta.test.ts`. Everything it brought is behind a field of the car's data that no other
car has (`AeroSpec.straightMode`, `EngineSpec.electric`, `CarVisualSpec.openCockpit`, the new `EngineSoundProfile` fields, the new `Blueprint` hooks) or behind
its body style, so the other five cars were bit for bit what they were until the four fixes at the end of this section: before them
`tests/probes/four-cars.test.ts` printed `ALL BIT-IDENTICAL` with the default ids and with `FOURCARS_IDS=mammoth`, and the audio regress-lab
(`node sandbox/audio/lab/run.mjs regress-lab.ts compare`) `27/27 scenarios identical` for each of the five other voices.

- **Active aero** (`AeroSpec.straightMode`; the rule is `src/physics/aero.ts`): the car's own areas are its corner mode, a CdA of 1.0 and 3.8 m^2 of
  downforce area, 43 % of it at the front; the straight mode, the front-wing flaps and the rear-wing flap laid flat, is 0.78, 1.18 and 1.56 m^2: 22 % less
  drag and 28 % less downforce. The flaps open over 0.4 s once the driver has been flat out (the pedal at 0.95 or more, no brake, a forward gear, not held on
  the grid) at 150 km/h or more, with the wheels on the ground and hardly cornering (the lateral acceleration the car has, and the one its steering asks for,
  v^2 δ / (L + 0.0022 v^2), both under 1 g), for 0.25 s without a break (`STRAIGHT_MODE_DWELL`: without it a governor pumping the throttle on a wet road had
  them chattering 10-20 times a second): half open 0.45-0.5 s after the throttle goes to the floor at 250 km/h, fully at 0.64-0.7 s. Open, they stay so
  through a part-lift to 0.8 and a bend of up to 1.25 g, and they close over 0.2 s on a lift, the brakes, a turn of the wheel, a corner or a jump, so the car
  always brakes and corners in corner mode. (The real rule opens them in a circuit's activation zones only; a circuit here has none, so the car's own state
  decides.) `Vehicle.beginFrame` decides the way once a frame; each substep moves the flaps and gives the aero block the areas in between, in a branch no
  other car enters. `VehicleState.aeroOpen` (0 corner mode .. 1 straight mode, absent for fixed wings) says where they stand: the body turns its flaps by it,
  the yoke's display shows it, replays record it. Flat out it does 330 km/h with the flaps working and 303 with the wings fixed shut.
- **The AI and the flaps** (`GripModel.straight` in src/ai/racing-line.ts, and src/ai/driver.ts): the speed profile's forward pass accelerates the car in
  straight mode where the physics would open the flaps, at 150 km/h or more on a line that asks under 1 g of it and where the engine, not the tyres, is the
  limit; the corner speeds and the braking pass are in corner mode, as the flaps close for both. On snow the throttle is held to what the tyres take and the
  flaps stay shut, so the profile at Isvik is the fixed wings' point for point. The driver's grip and drag where the car is (`gripAccel`, the winter throttle
  limit) follow `aeroOpen`, and everything it looks ahead at is in corner mode. The driving line and the braking assist share the profile.
  `tests/volta.test.ts`: the profile is never slower than the fixed wings', faster on a fifth of Aurelia and the same in its slowest corner; an AI lap of
  Aurelia has the flaps open for more than 25 s and shut a quarter of a second into every stop and every corner of 1.5 g.
- **The electric nitro** (`EngineSpec.electric`, the MGU-K: `{ powerKw: 350, torqueNm: 500, fullToKmh: 290, zeroAtKmh: 345 }`): on a car with the field the
  nitro is the motor and nothing else, with no push from the bottle (`NITRO_THRUST_G`) and no extra engine torque (`NITRO_POWER`). While a shot burns the
  motor adds min(500 Nm, P / ω) at the crank, times the shot's level and the throttle, through the clutch and the gearbox, so the traction control, the
  launch control, a shift and the limiter cut it as they cut the engine (the clutch holds 1.7 times the motor's torque more). P is `electricPower`
  (src/physics/engine.ts): 350 kW to 290 km/h, then 1800 - 5 v kW, nothing from 345 km/h, the 2026 rule made simpler (the rule's own last 5 km/h are
  steeper: where it allows 20 kW at 344 km/h this allows 80). The tank, two shots a lap of four seconds each (src/core/nitro.ts), the HUD gauge and the AI's
  use of it are every car's. A shot held from a standstill leaves 100 km/h where it was (2.4 s: the slicks are the limit), takes 200 to 4.15-4.5 s instead of
  5.6 and the top speed to 345 km/h, the motor's cut. With the nitro off (Settings) no shot is ever ready and the car is the engine alone, complete without
  it: every AI lap of `tests/ai.test.ts` is driven so.
  - **Its voice:** `CTL.NITRO` (slot 64, `CTL_LEN` 65) carries `VehicleState.nitro` to the engine voice, which only a profile with
    `EngineSoundProfile.electric` reads. The whine is locked to the crank on its 14th order (2.6 kHz at 11,000 rpm): 12-23 dB over the rest of the engine in
    its band while a shot deploys it, 14-18 dB under that while it harvests on a lift, a murmur on the throttle without a shot. `electricTaper` (kept equal
    to the physics' field; `tests/audio-volta.test.ts` checks it) scales the deploying share by the motor's power at the road speed (5 dB under at 320 km/h,
    11 dB at 340, none from 345), and out of a forward gear it deploys nothing.
  - **Its look:** no flame (`effects.ts` gives none to a car whose `EngineSpec.electric` is set: the data, not the id); the LEDs on the rear-wing endplates
    pulse three times a second while the boost deploys, from a quarter of their brightest to all of it (`uErs`), and the yoke's display lights its electric bar.
- **The body** (`src/carvis/bodies/formula.ts` and `formulaParts.ts`, `BLUEPRINTS.formula`): only the solid shapes are sculpted (the monocoque and its
  two-stage nose, the sidepods, the engine cover with its airbox and roll hoop, the gearbox and the crash structure), on cells 0.85 times the usual
  (`cellScale`: the nose is 12 cm across at its tip); the wings, the halo, the floor and its floor boards, the pushrod suspension, the mirrors, the rain light
  and the tailpipe are PartBuilder parts. Three hooks on `Blueprint`, absent for every other body, which builds as it did:
  - `farParts`, the coarse pieces the far LOD keeps (the wings, the rear one on a pylon, the halo and the helmet), so a Volta far away and the shadow it
    casts keep their silhouette; they are baked in the livery's colour on `PART.body` and `PART.halo` and dark elsewhere;
  - `moving`, parts posed every frame about a hinge (`MovingPart`; `poseMoving` in car.ts): the front-wing flaps turn 0.17 rad and the rear-wing flap
    0.45 rad times `aeroOpen`, each a mesh of its own in both near LODs;
  - `info.lamps`, the four lamps handed to the damage model where they are not sculpted zones it could find: the LED headlamps in the nose, and the endplate
    LEDs as the tail lamps.

  Its part ids: `PART.halo` (16: the livery's paint, and it never crumples; its central pillar flagged), `PART.ledRed` (17) and `PART.rainLight` (18),
  the last two in `DENT_PARTS`, so the lamps crumple with what carries them. Closed wheels (closing panels on 18 in rims, `wheels.ts` style `'formula'`) and carbon under
  the paint (`uDmgBase` 1). Its lamps: two small LED headlamps in the face of the nose's step, their beams starting at the nose's tip; no brake light; the
  rain light on the crash structure's tip, about 30 cm up, steady in the wet (from a wetness of 0.08, full at 0.3) and in the dark, the endplate LEDs lit
  with it, each dark when its lamp is broken and the rain light dimmed by each broken one, its lens and its light on the road alike. One central tailpipe
  over the crash structure, 41 cm over the floor and half a metre behind the rear axle (`formulaPoints` in layouts.ts and `buildTips` in effects.ts: keep
  the two the same).
- **The open cockpit** (`CarVisualSpec.openCockpit`): no windscreen, no wiper and no roof. The game hands the render the cockpit view of such a car as it
  hands it the hood camera (`setCockpitView(false)`, and the views' specs alike), so the rain beads on the lens, no wiper blade is drawn, and the wiper's
  sound, which follows the drawn blade, stays silent. `createCarSound(profile, isPlayer, seat, openCockpit)` tells the car's sound once: in its interior
  views (cockpit, hood, bumper) the engine and chassis voices are heard through a helmet, not a closed cabin (the exhaust within 4 dB of outside where a
  cabin takes 5.5 dB and more off it, the airbox over the helmet louder, no cabin boom, the wind as loud as outside: `tests/audio-volta.test.ts`), and
  `CarSoundImpl.cabin` is 0, so the rain ambience hears the open air (half way, in split screen, beside a closed car: `tests/audio-split.test.ts`). In the
  cockpit view `HudState.openCockpitView` lifts the nitro gauge over the right mirror on its stalk and stands the HUD's shift lights down for the yoke's own.
- **The cockpit and the cameras:** the driver lies back in a narrow tub, the seat reference at the hips 62 cm ahead of the middle of the wheelbase, the eye
  55 cm over it, 37 cm behind it and 1.45 m behind the front axle. The 2026 yoke, 28 cm across, turns 120 degrees each way (`steeringLock`: a ratio of 5 to
  the front wheels' lock), with two live parts the interior shader draws: `IPART.wheelDisplay` (57: the gear, the speed, the electric bar, the flaps' box and
  the revs) and `IPART.shiftLights` (58: fifteen lights from 62 % to 93 % of the limiter, all blue on it), fed by `uCluster` and `uYoke` (where the flaps
  stand, and the boost); the cabin's cluster face is off. The halo's central pillar is drawn at 35 % in the cockpit view (the body leaves it out by
  `uPillarGhost`, and a see-through copy, `createPillarMaterial`, draws it): a driver's two eyes see past it, where a one-eyed camera would show a bar dead
  centre. Two mirrors stand on stalks from the chassis's shoulders, out past the halo, their glass 19 × 5 cm (`MirrorLayout.housing.stalk`), and there is
  nothing in the cockpit (`interior` and `screen` are null). The hood view is the T-camera over the airbox, the bumper view a nose camera 70 cm ahead of the
  front axle and 12 cm over the nose's lower stage, and the chase anchor sits on the airbox behind the T-camera. A driver on the centre line has no shoulder
  to look over, so the cockpit's look-back cuts to the rear camera, as the hood and bumper views do (`seatCentre` in the `CameraRig`; a seat off the centre
  line looks back as before).
- **Damage:** the LMP-X's profile (downforce at both ends, the engine in the middle: the table above), its share of the downforce taken from the areas
  wherever the flaps stand, and an outline of its own on the HUD (`SHAPES.formula`). Badly bent (everything at 1.0) it laps 1.8-4.6 % slower for an AI
  driver told of it, the LMP-X 2.2-3.6 % (`DMGCAL=lap npx vitest run tests/probes/damage-calib.test.ts`, Aurelia, Kuroyama, Brennwald and Portovela).
- **The four fixes that change the other cars**, one commit each, so any can be dropped:
  - **Stability control counts the downforce** (src/physics/vehicle.ts). ESC's yaw ceiling was mu·g/v, the most a car without wings can turn, so at speed it
    braked a car with wings back to that: with the Standard aids the LMP-X held 2.67 g where its tyres hold 3.02 at 250 km/h, and the Volta 2.27 g at
    225 km/h where they hold 3.71 at 241. The ceiling is now the larger of that and the lateral acceleration the car has, over the speed (a car may turn as
    hard as it is turning while its tyres hold more than the weight alone allows, and no harder than they hold it on the road it is on, wet or dry), and the
    understeer the reference takes for the steering, 0.0022 v^2, is scaled by g / (g + downforce/m), with the downforce of the last substep (slipstream,
    damage and the flaps included; the Mammoth's lift gives it a little more). Lateral g held with the Standard aids (ESC off in brackets): the LMP-X
    3.017 g at 250 km/h (3.015), the Volta 3.140 g at 200 (3.126) and 3.602 g at 235 (3.709 at 241); the road cars and the Mammoth the same to 0.001 g;
    ESC acts in 7-13 % of the frames above 1 g (26-60 % before). In standing water the Volta spins in none of 70 lane changes at 160-280 km/h. What it
    gives up: a flick of the wheel flat out on a dry road slides the Volta and the LMP-X up to 12.0 and 10.8 degrees (9.5 and 9.4), and the Volta's dry
    lift-offs at 120 and 150 km/h 10.4 and 9.7 degrees (3.7 and 2.5). `tests/handling.test.ts` holds it: over 95 % of the grip with ESC off at 250 km/h,
    and in standing water a stop at full lock from 250 km/h and a flat-out lane change at 240 both under 25 degrees. The AI drives with ESC off, so no AI
    lap or pack moves; in the guard only the open-loop drives with the default aids differ.
  - **Stability control counts the water** (src/physics/vehicle.ts): the friction in its ceiling is what the tyres hold on the ground under each wheel with
    the water on it, the same wet grip and aquaplaning the tyre forces use (on a dry road the old sum, and on snow what it was: the fresh snow already
    counted). In the rain ESC therefore calls a slide what the wet tyres no longer hold. The worst flat-out lane change in standing water with the
    Standard aids: the Vanta GT 15 degrees (45), the Kestrel R 10 (18), the Ronin 86 15 (19), the LMP-X 11 (17), the Mammoth 11 (12), the Volta 11 (21);
    over 384 wet runs of lane changes, lift-offs and stops at wetness 0.75 and 1 the worst slide fell for every car, and the dry, snow and ice runs are the
    same to the bit. What it leaves: in three ABS stops at wetness 0.75 (the LMP-X trail-braking at 120 km/h, the Kestrel R at 150, the Vanta GT at 250)
    the car ends 3-6 degrees more sideways than before, because ESC's brake on the outer front wheel goes on past the ABS, which keeps that wheel's lower
    pressure afterwards (a change to ESC's braking under ABS would be one for every car, wet and dry). `tests/handling.test.ts` holds it: the road cars'
    and the Mammoth's flat-out lane changes at 80 and 120 km/h in standing water stay under 20 degrees (the Vanta GT reached 45 before). In the guard
    only the drives with the default aids on wet ground differ.
  - **The AI's braking ahead counts the downforce in clean air** (`brakeReach`, src/ai/driver.ts): the reach of a stop is the exact distance for a
    deceleration of cap·(1 + c u^2 / g), the old sqrt(va^2 + 2 cap d) to the bit where c is nothing; it is the corner mode's for the Volta, the Mammoth's
    lift counts against it, and the nitro's look ahead (`cornerBrakeSpeed`) uses it too. Behind another car (one in the traffic window ahead) it is the old
    reach of the weight alone: in a wake a car has up to 22 % less downforce than its profile counts, and the car ahead brakes where it brakes. A stop never
    counts more downforce than it began with (`brakeDown`): a car that left the window and came back into it mid-stop let off the brakes a frame at a time.
    Measured (`tests/ai.test.ts`, alien, second laps): the LMP-X 0.41 % quicker dry and 0.48 % in the storm, the Volta 0.50 % in both, the road cars and the
    Mammoth within 0.07 %; the hardest braking over 0.2 s of a solo lap of the four road circuits went to 2.83-3.13 g for the LMP-X (2.04-2.25) and
    3.37-3.80 g for the Volta (2.29-3.71).
  - **The AI's steering counts the downforce in clean air** (the front tyres' slip angle in the path follower, src/ai/driver.ts): worked out of the weight
    alone, it had a car with wings ask its fronts for twice their grip in a bend of 3.2-3.7 g, run wide and be braked off the asphalt. Now the downforce
    presses them too, in clean air only (behind another car it fades to the weight alone over `STEER_DOWN_TIME`, 0.3 s: counted there too, one-make Volta
    packs hit the walls of Kuroyama's narrow corners twice as often), and not on a winter circuit, where it gained nothing. Measured: the Volta laps
    Brennwald in 1:34.80 (1:37.30) and Aurelia in 1:21.88 (1:22.70), the LMP-X moves by under 0.2 % and the road cars and the Mammoth by under 0.12 %, and
    neither racing car runs more than half a metre past the asphalt's edge on a solo lap of the four road circuits, dry or wet (`tests/volta.test.ts` holds
    Aurelia and Brennwald to no time past it at all). Isvik is bit for bit what it was.
- **On a lap and in packs**, with all four (the AI drives with ESC off, so the two ESC fixes do not move these): the AI drivers lap the road circuits 3.9-5.7 % quicker in the Volta than in the LMP-X dry and 5.1-6.3 % in a
  storm, and Isvik level with it (0.1 %: `tests/ai.test.ts`). The brief asked 7-12 %, which the engine alone, with the LMP-X's power for its weight (0.71
  against 0.73 hp per kg), does not give. In 48 races of twelve on Aurelia, Kuroyama and Brennwald, dry and wet, as the Mammoth was
  measured (`PACKSEEDS=1 SEEDS=0..7 CAR=volta` or `CAR=mixed npx vitest run tests/probes/pack.test.ts`), no car needs a reset and mixed grids of the six cars then hit no wall; one-make grids of Voltas hit a
  wall twice, at Kuroyama in the dry, at a narrow corner (8 m of asphalt, the wall 2.2 m past its edge) where they scrape it on the first lap in 3 races of 24
  seeds: a matter for the traffic planner, left as it is. With the nitro on, one-make and mixed grids hit no wall and need no reset on any circuit
  (`tests/probes/nitro-probe.test.ts`). The braking assist laps every circuit in it without a reset, though dry its centre is past the asphalt's edge for
  14.3 s of two laps of Kuroyama, and in the wet it runs wide out of the hairpin at 3.4 km and touches the wall twice at 2 m/s, as the LMP-X does
  (`tests/probes/brake-assist.test.ts`).

## The Dieci: a 2004 V10, a launch control and a throttle map

`CARS[6]`, class `Formula`, body style `'formula'` with `CarVisualSpec.formulaEra` 2004: a single-seater of the last V10 years, 640 kg with its driver and an
average fuel load (46 % of it on the front axle), 912 hp from a 3.0 L V10 (375 Nm at 16,500 rpm, 680 kW at 18,500; it shifts at 19,000 and is cut at
19,300), 7 speeds and rear drive, on grooved dry tyres on 13-inch rims (325 mm front, 375 mm rear, 660 mm tall), with fixed wings (3.95 m^2 of downforce
area, 44 % of it at the front, and a CdA of 1.25) and nothing electric: its nitro is the ordinary bottle, so with the nitro off nothing is missing. The
numbers it is held to are in `tests/dieci.test.ts` (`MAMMOTH=drag,brake,pad,snow CAR=dieci,volta,lmp-x npx vitest run tests/probes/mammoth-probe.test.ts`
prints the table; `tests/physics.test.ts` holds the class to a skidpad under 2.75 g), its look in `tests/carvis-formula04.test.ts` and its voice in
`tests/audio-dieci.test.ts`. Everything it brought is behind a field of the car's data that no other car has (`EngineSpec.launchRpm`,
`EngineSpec.throttleGamma`, `CarVisualSpec.formulaEra`, the exhaust side `'periscope'`, `EngineSoundProfile.exhaustSystem` `'short'` and `ignitionCut`),
never behind its id, so the six other cars are bit for bit what they were in their physics, AI, geometry and voice: `tests/probes/four-cars.test.ts`
prints `ALL BIT-IDENTICAL` with the default ids, with `FOURCARS_IDS=mammoth` and with `FOURCARS_IDS=volta`, `tests/probes/geom-hash.test.ts`
(`GEOMHASH=compare`, against a file recorded on main before the Dieci) `geomhash: 190 entries: ALL IDENTICAL` for the six other cars at every quality
level, and the audio regress-lab `27/27 scenarios identical` for each of the six other voices. Two things change for every car on purpose, neither in
how it drives or sounds: the nitro flames start at the pipes (below), and the car picker's power bar is out of 1000 hp (750), so that the Dieci's
912 reads stronger than the Mammoth's 710.

- **The launch control** (`EngineSpec.launchRpm`, `Vehicle.launchRpm`): the engine speed the launch control holds a standing start at on a full throttle,
  against the clutch on the grid and while it slips; on a part throttle as much less as a road car's. Absent, it is a road car's: half the redline, at most
  4600, and at least 900 over the idle, which would hold a V10 that idles at 4000 at 4900, barely off its idle. The Dieci leaves the line at 10,000 rpm, as a
  car of its time did: about 10,400 on the grid with the pedal flat, and 0-100 km/h in 2.48 s from a grid start, the engine already held there. Floored from
  the idle (`tests/physics.test.ts`) it is 2.63 s, 0.17 s slower than held at 4900: the engine first revs past 8700 rpm before the clutch bites, and the
  clutch then slips up to 54 km/h, not 26, at what the tyres take at rest, the rear wheels at a steady slip with no burst for the traction control to cut.
  **On a winter circuit** every car is held where a road car is: on studs a launch at 10,000 rpm mostly slips the clutch, and on ice the traction control is
  worth 0.5 s to 100 km/h there (13.7 s against 14.1 without it) where held at 4900 it is worth 1.5 s (12.5 against 14.0; 9.7 against 10.7 on snow).
- **The throttle map and the engine braking** (`EngineSpec.throttleGamma`): a pedal p opens the throttle to p^throttleGamma (1.3: a third of the pedal is
  a quarter of the throttle, half of it four tenths), and the traction control, the stability control and the limiter cut what it opens. In this model the
  engine braking is also what every part throttle loses (the torque is th·full - (1 - th)·braking), so the two are one choice, and the map is what lets the
  Dieci have half a bare V10's drag, as the engine-braking maps of the period left it:
  - With 110 Nm, a bare V10's or more, the engine held the rears locked in a wet stop with the wheel turned once ABS had let their brakes go, the gearbox,
    reading the slowed rears, dropped to first, and in standing water the car spun in two of eight such stops from 250 and 180 km/h with the AI's aids.
  - With 50 Nm (half of 95) and no map, 35 % of the pedal gave 26 % of the torque at 17,000 rpm, and in first gear on snow the power slide of
    `tests/winter-handling.test.ts` went from 10 to 30 degrees of body slip in 0.17 s, where it asks for more than 0.25.
  - With 50 Nm behind the map, 35 % of the pedal gives 16 %, the slide takes 0.37 s, none of the eight wet stops spins (30 degrees at worst), and a dry
    lap of Isvik is 2:15.0 (2:16.5 with 110 Nm). A coast in gear slows the car at 0.86 g from 300 km/h in 7th and 0.36 g from 120 in 2nd.
  - `VehicleState.throttle` reads the throttle after the map and the cuts, and `VehicleState.throttlePedal` the pedal through the map, where the throttle
    body stands before the cuts: the voice takes the ratio of the two for the share of the firings the traction control cuts, and so hears the map as a
    smaller throttle, not as a cut (`tests/audio-dieci.test.ts`).
- **Tuned to the brief**, nitro off (the brief in brackets): 0-100 km/h in 2.63 s, 2.48 from a grid start (2.5); 200 in 4.67 s, 4.50 (4.5); 300 in 9.4 s,
  9.2 (8.8); 332 km/h flat out in 7th at 18,560 rpm (330); 2.64 g on the skidpad (2.6-2.7); 2.7, 3.4 and 4.3 g at 150, 200 and 250 km/h (2.7, 3.3 and 4.1,
  give or take a tenth); 18.3 m from 100 km/h (18-20) and 55 m from 200 (58-60); 4.7 g at the most braking from 300 km/h (4.5-5: the test's stop,
  from 309 km/h after a second flat out in 7th; 4.65 with the car held at 300 km/h first); 66 % of its dry grip at a wetness of 0.75 and 56 % in
  standing water. The tyre is a mu of 1.65 with a load sensitivity of 0.2 (the Volta's slick 1.75 and 0.12): a grooved tyre loses more of its grip
  under load, 1.87 on the 1.4 kN a front wheel carries at rest and 1.47 on the 7 kN of a fast corner. The period's 4.1 m^2 and 1.30 were worked out
  in air of 1.18 kg/m^3; in the game's 1.225 the same forces are 3.95 and 1.25. Two targets are missed, for reasons in the model rather than in the
  tune:
  - **0-300 in 9.4 s, not 8.8.** The drag that sets the brief's 330 km/h leaves too little at 250-300 km/h: at 300 the car has 610 kW at the wheels against
    about 5.6 kN of drag and rolling. The brief's figure is a point-mass model's, in thinner air and without the 60 kg or so of rotating inertia the wheels
    and the engine add in 7th; a CdA of 1.1 gives 8.75 s, but 344.5 km/h flat out.
  - **200-0 in 55 m, not 58-60.** Braking and cornering share one friction circle and ABS holds each wheel at its own limit, so the grip that pulls 3.4 g
    sideways at 200 km/h stops the car at 4.2 g as it passes 200; 58 m would want about 6 % less grip at 100-200 km/h, which would take the skidpad to
    about 2.45 g and the lateral g at 150 km/h to 2.5. BMW's media kit of 2004 gave 55 m. The brake balance does not help, and lighter brakes only lower
    the peak from 300: 2600 / 1750 Nm ask for 4.2 g, and 2500 / 1700 left 4.52 g there (4.57 in the test's own stop, under `tests/dieci.test.ts`'s 4.6).
- **The AI** has no code of its own for the Dieci: the Volta's four fixes carry it. Its drivers (alien, nitro off: `tests/ai.test.ts`) lap the four road
  circuits in 0.942 of the Volta's time dry and 0.944 in a storm (the brief asked about 0.945): 0.92-0.93 on Aurelia and Brennwald, 0.96 on Kuroyama, and
  Isvik, where grip and not power sets the pace, in 0.97 dry and 0.99 in the snowfall. Every lap is clean (no reset, no impact, no time off the road), the
  tyres in their window and the discs at 800 °C at most. In 48 one-make races of twelve on Aurelia, Kuroyama and Brennwald, dry and wet (`PACKSEEDS=1
  SEEDS=0..7 CAR=dieci npx vitest run tests/probes/pack.test.ts`), no car hits a wall or needs a reset. The one-make Voltas' first-lap scrape of
  Kuroyama's narrow corner is rarer in Diecis, not gone: in eight more races there, dry (`TRACK=kuroyama WET=0 SEEDS=30..37`), one Dieci, tenth on the
  grid, touched its wall once, on the first lap at 820 m and 2.1 m/s, where the Voltas of the same seeds touched a wall there four times. In 48 mixed
  races of twelve (`CAR=mixed`, the field of that time: two each of the Vanta, Kestrel, Ronin, LMP-X and Mammoth, one Volta and one Dieci; with the
  Taccola the eighth car of the roster the second Mammoth's place is the Taccola's) no car needs a reset and the
  Dieci hits no wall (off the road for 0.11 s a race at Kuroyama dry, and nowhere else), but road cars touched the wall at Brennwald three times, at
  2.3-4.7 m/s, each running wide as it moved out to pass the car ahead, with no Dieci within 60 m; the same field at Brennwald with seeds 8-15 touched
  none, so it reads as the chance of a different race order, not as anything the Dieci does. In traffic it pumps its brakes more than the Volta, which
  `tests/dieci.test.ts` holds where it is (see the known limits below). The braking assist (the Beginner aids, the path follower at the wheel) laps every
  circuit in it, dry and wet, without a wall hit or a reset, its centre past the asphalt's edge for 3.0 s of two laps of Kuroyama dry (the Volta's 14.3).
- **The body** (`src/carvis/bodies/formula04.ts` and `formula04Parts.ts`): `BLUEPRINTS.formula` sends a spec with `formulaEra` 2004 to `makeFormula04` and
  the Volta's, as before, to `makeFormula`, and the 2004 body is built with the Volta's toolkit (`formulaParts.ts` exports `element`, `edges`, `plate`,
  `plates`, `rods` and `smooth`, whose output is unchanged). That table and the wheel (`styleForBody` in wheels.ts and `wheelLook` in layouts.ts,
  which take `formulaEra` as an argument) read the era themselves; every other place in carvis that differs by era (the cockpit, its steering wheel and
  the cameras, the mirrors, the livery's layout, the tyre's lettering and its colour, the body's lamps and periscopes) reads it through small pure
  helpers in layouts.ts (`isFormula04`, `formula04Points`, `formulaCockpit`). `effects.ts` imports nothing from carvis, so its light points and its
  periscope tips repeat `formula04Points`' numbers (below). Sculpted: the tub and the high pointed nose (its tip 0.97 m ahead of the front axle and 0.33 m up),
  the undercut sidepods with rounded inlets and the periscopes on their tops, the airbox and roll hoop to 0.95 m, the deep engine cover with no fin, the
  crash structure. Parts: the front wing hung under the nose on two pylons, dipped into a spoon in the middle, with big endplates; the bargeboards, a keel
  and the flip-ups; the floor and the large diffuser of the years before 2005, with five strakes; a rear wing of two elements, its flap's top 83 cm up under
  endplates of 84.5, over a beam wing; pushrod suspension, its arms ending inside the 13-inch rims; no halo, no fin and nothing that moves. The far LOD keeps
  both wings, a pylon to the nose, the beam wing, the floor and the helmet.
  - **The periscopes** are sculpted with the sidepods they stand on, so a dent moves the two alike. Each mouth is an open pipe, an oval 10 x 7 cm with its
    long axis along the car (`periscopeMouth04`): a carbon lip 12 mm proud of the stack's top (`PART.carbon`, so it crumples with the body) round a black
    bore, with 14 mm of soot round it. **The chimneys** on the sidepods' shoulders are parts (`chimney04`, `PART.body`: stacks in the livery from 9 cm
    inside the pod to an open top, a grille 15 mm down inside the lip), where sculpted they came out as lumpy bumps.
  - **Its lamps:** two small LEDs in the tip of the high nose, their beams from 2 cm ahead of it, and the rain light, an upright block on the tip of the
    crash structure 35.5 cm over the floor and 48 cm behind the rear axle (within 10 cm of the centre line, at least 35 cm up and 45 cm behind the axle, as
    the rules of the time had it), steady in the wet and in the dark as the Volta's is. Its two halves are the damage model's tail lamps (`info.lamps`: the
    car has no other rear light). `effects.ts` takes every car's light points from `lampPoints`, and the Dieci's and its periscopes' from the same numbers
    as `formula04Points` (`tests/render-fx.test.ts` keeps them equal).
  - **Its default livery:** shards of charcoal and white over burnt orange, number 19 (the revs); the opponents' orange car is split in black, so a one-make
    grid tells the two apart.
- **The 2004 wheel** (`wheels.ts` style `'formula04'`; `styleForBody` and `wheelLook` take the era): a 13-inch forged rim with twelve thin spokes in a deep
  dish, a centre-lock nut, the tall sidewall a 13-inch rim leaves in a 660 mm tyre and, through the spokes, the brake duct's drum the 2026 wheel closes
  with. Only the Dieci's look has grooves (`WheelLook.grooves`, in metres from the tread's centre line: the inner and the outer groove's centres 25 and 75 mm
  out, 7 mm half width, 2.5 mm deep). A wheel material built with `{ grooves: true }` draws them, its program with a cache key of its own
  (`xr-wheel-v3-grooves`); every other car's wheel program is the text it always was. Its tyres carry white lettering (XENO RACING, the size, GROOVED • DRY),
  where the 2026 car's are in the medium compound's yellow. The same program reads the lettering the right way round on the inboard sidewall, which the
  cockpit and the T-camera see; every other program maps it the same way round on both faces, so seen from inboard it is mirror-written, and the
  Volta's stays so, as it was before the Dieci (`tests/carvis-formula04.test.ts` checks both programs' text).
- **The cockpit and the cameras** (`formulaCockpit(spec)` in layouts.ts: each single-seater's eye, posture, wheel, T-camera, nose camera, chase anchor,
  mirror glass and stalk, and the rear camera of the HUD's mirror strip; `eyePoint`, `computeLayout`, `styleFor` in interior.ts and mirrorLayout.ts read it,
  and the Volta's numbers are the literal ones it had, which `tests/probes/geom-hash.test.ts` shows): the eye 73 cm up and 1.42 m behind the front
  axle, 10 cm over the tub's sides beside the helmet (the body sets them from it), the driver lying back 63 degrees from upright.
  - **The 2004 steering wheel** (`WHEEL04` in interior.ts): a carbon butterfly 27 cm across with three live parts, drawn by branches of the one interior
    shader built from global constants, as the Volta's yoke is (every interior material shares one program): `IPART.wheelDisplay04` (59: a small backlit
    display, dark figures on yellow-green, a bar graph of the revs, the gear and the speed), `IPART.shiftLights04` (60: ten round lights along the top edge,
    four green, three red and three blue, coming on from 85 % of the limiter to 98 %, 18,924 rpm, just under the 19,000 rpm upshift, all blue on the
    limiter) and `IPART.wheelButtons04` (61: nine coloured buttons and the pointers of four rotary switches). There is no halo pillar to draw.
  - The T-camera stands on the airbox over the helmet, the nose camera 45 cm ahead of the front axle and 14 cm over the nose. The mirrors stand on stalks
    from the front of the sidepods, their glass 15 x 5 cm placed where the Volta's lands on the screen (40.2 degrees out and 7.5 under the eye, the Volta's
    39.8 and 8.0: `tests/carvis-mirrors.test.ts`), so the open cockpit's HUD fits round them as it is. The look-back to the rear camera, the rain on the lens,
    the helmet and the HUD's shift lights stood down come from the data (`openCockpit`, the seat on the centre line), as they do for the Volta.
- **The nitro flames, every car:** `nitroFlames` (effects.ts) placed the body's origin on the far side of the centre of mass from where the backfires, the
  steam, the debris and the light list place it, so a shot's flames started 2 x bodyCgZ along the car from the pipes: 63 cm inside the Kestrel R's body,
  16 cm behind the Vanta GT's pipes. They start at the pipes now, the Dieci's at the mouths of its periscopes, rising up and back (`buildTips`, exhaust side
  `'periscope'`). Visual only: nothing else reads it, and the Volta's boost throws no flame (`tests/render-fx.test.ts`).
- **The voice** (`dieciSound`: ten cylinders in a V on a flat crank, so it fires evenly five times a turn, 3.0 L and no turbo; `tests/audio-dieci.test.ts`):
  - **The short exhaust** (`EngineSoundProfile.exhaustSystem` `'short'`, read in `deriveVoicing`): each collector goes straight out through a short open
    pipe, the pipes after the collectors 0.65 of a merged exhaust's length, the closed end reflecting 0.2 of what reaches it (0.78) and the open end 0.45 of
    what it did. The pipe resonances that ripple a long exhaust's note over the top of a 19,000 rpm engine's revs are damped: steady flat out from 14,500 rpm
    to the limiter the note rises 0.7 dB every 1000 rpm, 0.27 dB rms about that line (0.43 at most), where through the merged exhaust it rises 0.3 dB
    with 2.4 dB rms about it (4.8 at most: `DIECI_SWEEP_LOG=1` prints them), and a close-ratio gearbox would leave each gear quieter at its top than at
    its bottom. Through the physics flat out from rest the 4th, 5th and 6th gears rise 0.9, 0.9 and 0.8 dB, and no gear from the 3rd on sags by more
    than 0.4 dB.
  - **The ignition cut** (`EngineSoundProfile.ignitionCut`): what holds the throttle under the pedal while it is down (the traction control, the
    stability control, the launch control, a downshift's blip with the pedal flat) is cut from whole firing events, each cylinder's spark cut at random
    with the share of the torque taken, the throttle left open. The firings left burn at the
    pedal's load, a cylinder whose spark is cut pushes out a weak pulse, and a cut charge lights in the pipe at crackle x 24 times a second times the share
    cut, on a hazard of its own (on the overrun's shared timer few cuts popped). The share is 1 - `throttle` / `throttlePedal`, the pedal through the map
    (above). Without the field none of it runs and no random number is drawn, so every other voice is what it was to the bit. In 1st gear flat out from rest
    the stutter is 3 dB and more louder than the same torque heard as a lighter load; on the grid with the pedal flat the launch control holds about 10,400
    rpm with nine firings in ten cut, 8.5 dB louder than heard as a lighter load.
  - **Its shifts:** the physics' 30 ms upshift is an ignition cut (`shiftDip` 0.04, the shut throttle bridged as for the Volta's flick): heard from 6 m
    behind the car flat out from rest, from the 2-3 on the note is under -3 dB for 28-32 ms and 9-12 dB down at its deepest, at 60 and at 144 frames a
    second (the Volta's flick is 8-16 ms, a road car's gap 70). **The 1-2 is longer** wherever the traction control is working as the car changes up at
    about 107 km/h: from the grid, and flat out in 1st, as out of a slow corner. The rear tyres slip at 2nd gear's first push, and the traction control
    clamps the throttle to 0.08-0.17 of the pedal for about 50 ms, which the voice hears as up to nine firings in ten cut, then lets it back past half
    the pedal after about 150 ms. Flat out from rest the note is under -3 dB for 84 ms of the shift's first 150 ms at 60 frames a second and 124 at 144,
    and for 156 and 212 ms of its first 300; rolling from 50 km/h in 1st for 88 and 116 ms, and 176 and 200. On a wet road (0.75) the throttle stays
    under a fifth of the pedal for about 150 ms. The physics is left as it is (`tests/audio-dieci.test.ts` bounds all of this, and `DIECI_SHIFT_LOG=1`
    prints it). Every downshift is blipped by the gearbox (a throttle of its own, which the map does not touch): braking from 300 km/h in 7th the car
    changes down six times in 1.7 s, each blip 5-10.5 dB over the overrun, and a backfire stands 17 dB over the overrun.
  - In its interior views it is heard through the helmet, as the Volta is. In split screen a Vanta and a Dieci side by side are 1.44 dB over one Vanta in
    `tests/audio-split.test.ts` (`SPLIT_AUDIO_LOG=1`), inside the 1.5 dB it holds every pair to. That test drives the voices with
    `sandbox/audio/drive-sim.ts`, a stand-in for the game's physics whose revs and gears are not the game's: driven by the real physics (a scratch lab
    with the test's own mix, seeds and trim), the Vanta's pairs with the three racing cars come out a quarter to half a dB louder, the LMP-X's and the
    Volta's as well as the Dieci's, which is then 1.69 dB over one Vanta (its loudest second 0.70 dB over). The nitro has no voice of its own: the
    bottle only brings the revs and the gears quicker.
  - **The bench** (`sandbox/audio/bench.ts`) turns the revs to 20,000 rpm, and its exhaust is a select of merged, dual and short (the toggle it replaces could
    set only dual or merged). **The previews:** `node sandbox/audio/lab/run.mjs dieci-previews.ts` drives the real physics through the game's control mapping
    and writes nine scenes to `previews/dieci/`, each an MP3 and a spectrogram: the idle and blips, a run from rest outside and in the cockpit, a flyby at
    300 km/h, the lift-off and the overrun, a nitro shot, the Volta's run and then the Dieci's, the LMP-X's and then the Dieci's, and a grid start held through
    the countdown.
- **Damage:** the LMP-X's profile (downforce at both ends, the engine in the middle), on the Dieci's own 1.74 and 2.21 m^2 of lift area, the most of
  any car (the LMP-X has 1.55 and 2.05, the Volta 1.64 and 2.16 in corner mode: `src/core/mechanical.ts`), and the open-wheeler's outline on the HUD
  (`SHAPES.formula`). Badly bent (everything at 1.0) it laps 1.9-5.1 % slower for an AI driver told of it, every lap clean
  (`DMGCAL=lap DMGTRACK=aurelia,kuroyama,brennwald,portovela DMGCARS=dieci npx vitest run tests/probes/damage-calib.test.ts`).
- **Known limits**, left as they are because fixing them would change the Volta, or every car:
  - Replays do not record the clutch, so a replayed shift sounds unlike the live one, in every car.
  - In the wet with the wheel turned, the automatic gearbox chooses its downshifts by the driven wheels' speed, and the engine's drag still acts on a wheel
    that ABS has released: a car with more engine braking than the Dieci's can spin in such a stop.
  - The AI's traffic window has no hysteresis on its entry test: a car ahead drops in and out of it from one frame to the next, and the speed it caps the
    car at with it; most of the Dieci's extra brake pumps at Aurelia, 16 of 20 in its first braking zone, fit that (`tests/dieci.test.ts`'s pack race).
  - Road cars sometimes run wide at Brennwald in traffic as they move out to pass.
  - Flat out at the limit of a bend from 150 to 240 km/h the Dieci has more power than its rear tyres hold: with the default aids and the stick held at
    0.5 it slides 15.9, 16.3 and 16.5 degrees at 150, 200 and 240 km/h, caught by the stability control and slowed by it (from 200 to 157 km/h in 4.5 s),
    where the Volta holds 2.8 and 2.4 degrees at 200 and 240 (in the same bend at 100 and 150 km/h the Volta drifts 13-14 degrees and the LMP-X 14-15).
    At 200 km/h 0.8 of the pedal holds it at 5.4 degrees, and at 280 flat out it holds 4.5 (`tests/dieci.test.ts`, `DIECI_BEND_LOG=1`). The traction
    control reads the rears' slip along the road, not across it, and changing that would change every car; moving the downforce rearward would plant
    the Dieci, but it is a change to its tune and its numbers, left as it is.

## The Taccola: a road hypercar, a semi-slick, a wing that lies down and a mesh with edges

`CARS[7]`, class `Hypercar`, body style `'hyper'`: a mid-engined road car, the top of the road cars, between the Vanta GT and the LMP-X (taccola: the
jackdaw, and the name the Sienese engineer Mariano di Jacopo went by). 1340 kg with its driver and fuel (40 % of it on the front axle, the
centre of gravity 44 cm up), 986 hp from a 6.4 L naturally aspirated V12 (760 Nm at 7000 rpm, 735 kW at 10,000; it shifts at 10,300 and is cut at 10,600), 7 speeds and rear
drive, on semi-slicks (275/30R20 and 345/30R21) and with a rear wing that lies down on the straights; nothing electric, and its nitro is the ordinary
bottle. The numbers it is held to are in `tests/taccola.test.ts` (`TACCOLA=all npx vitest run tests/probes/taccola-probe.test.ts` prints the tables
beside the Vanta GT and the LMP-X; `tests/physics.test.ts` holds the class to its own bounds), its look in `tests/carvis-hyper.test.ts` and its voice
in `tests/audio-taccola.test.ts`.

Everything it brought is behind a field of the car's data that no other car has (the body style, `Blueprint.sharp`, a `TireSpec.slick` between 0 and 1,
`AeroSpec.straightMode` on a car that is not a single-seater, `EngineSpec.noseRadiators`, `EngineSoundProfile.exhaustSystem` `'twin'`, `induction` and
`loudnessDb`), never behind its id, so the seven other cars are what they were: `tests/probes/geom-hash.test.ts` (`GEOMHASH=compare`, against a file
recorded from a tree at the skeleton, `GEOMHASH_IDS` the seven) prints `geomhash: 221 entries: ALL IDENTICAL`, the audio regress-lab `27/27 scenarios
identical` for each of the seven other voices, and `tests/probes/four-cars.test.ts` `ALL BIT-IDENTICAL` with the default ids and with `FOURCARS_IDS` `mammoth`, `volta` and `dieci` (against files recorded at the skeleton).

- **The body** (`src/carvis/bodies/hyper.ts`, its parts and what other modules look for in `hyperParts.ts`; `tests/carvis-hyper.test.ts`): a low body
  the whole plan of the car, whose top is the floor of two open channels beside the nose, the shoulder along the doors and the floor of two valleys
  beside the engine; on it a fuselage (a beak of a nose, the cowl, and behind the cabin a spine that runs to the tail), a teardrop canopy, and four
  pontoons over the wheels, the front ones bending in towards the nose so that the plan of the nose is the low body's. The radiators' mesh is in the
  channels' floors, the engine's vents in the valleys', a scoop stands on the roof (the car's 1.17 m is to its top; the roof is 1.12 m up), the tail
  is a lamp across its whole width over a meshed fascia with four tailpipes in a cluster, and under that a diffuser tunnel with four fins.
  - **The flank** is the low body's wall alone from one wheel to the other (`hyperFlank`: the pontoons stay inside it), upright from 30 to 60 cm off
    the ground, and the scallop is cut in it relative to that same curve (`hyperGroove`): an upper face runs in under a lip, 5 cm behind the front
    arch and 18 cm where it ends, and a lower face curves out and down to meet the flank again as a tangent 20 cm below, so the hollow has one edge,
    the lip, and leaves the flank without one. It ends in a wall that leans forward at the top, and the intake's mesh in that wall is a part. Cut
    from a fixed plane it left the flank at an angle wherever the flank was not that plane, a saw-tooth the length of the door.
  - **The glass** is the canopy from its belt up, but for a 5.6 cm pillar each side of the windscreen, the roof panel and its rail, and the tail:
    the pillar runs from 57 cm out at its foot to 42 at the header, 12 cm to the left of the driver's eye (the seats are 30 cm from the centre
    line). With the roof 30 cm narrower than the belt each side and the seats at 34 it crossed the middle of the view.
  - **The wing** is one moving part (`Blueprint.moving`, `drive: 'aero'`, as the Volta's flaps): a blade on two arms that turn 0.3 rad about a hinge
    in the valleys' floor. In corner mode, and at rest, the arms stand and the blade is pitched 0.3 rad, its trailing edge high; in straight mode
    they lie down and the blade comes down flat over the tail, 8 cm and more lower. The far LOD keeps it as a slab (`farParts`).
  - **Wheels, lamps, cockpit:** nine swept blades round a centre lock (`WheelStyle` `'blade'`), a semi-slick with two shallow grooves a side and a
    road tyre's markings; a blade of daytime light over a round projector in each pontoon's face, and the tail's lamp is the tail light and the
    brake light; the flames come out of the four tailpipes (`hyperPoints`, `src/render/effects.ts buildTips`: `tests/render-fx.test.ts` keeps the
    two the same). The cabin is two bucket seats under the canopy, a low dash and a slim console, door mirrors on stalks from the doors'
    shoulders, and where a rear-view mirror would hang a display of the rear camera, as the LMP-X has (the spine fills the view behind).
- **The mesher's sharp mode** (`polygonize.ts` `sharp`, asked for by `Blueprint.sharp`; off for every other body, whose meshes are bit for bit what
  they were). Surface nets put a vertex at the centroid of a cell's edge crossings, which steps from one face to the other along any crease that is
  not on the grid: on this body about 2 % of the triangles lie more than 4 mm off the field, across its creases, and a glossy paint shows each one.
  The sharp mode is dual contouring with what it took to make an edge a line:
  - each vertex is the point nearest the tangent planes of the surface at its cell's edge crossings (a least-squares fit, held to the crossings'
    mean by a 250th of their weight where the planes do not say, firmly if the answer lands outside the cell, and never outside the cell); the
    crossings are found on the field itself and their normals taken from four points under a millimetre apart;
  - a face that cuts a corner off a cell between two samples crosses none of its edges: when the point is off the surface and the surface nearest
    to it faces a way no crossing did, that face's tangent plane joins the others and the point is solved again, which puts it on the crease;
  - a quad with two opposite corners on a crease is bent along that diagonal, and is split along it (the diagonal whose middle is on the surface);
  - hard edges by smoothing groups: the triangles round a vertex are sorted by their planes, two groups when two of them are more than 55 degrees
    apart, and the vertex is copied, a copy to a group, each with the field's own normal a little way into its face; a vertex of one group keeps the
    field's normal unless it is more than 12 degrees off the mean plane of its triangles (a crease beside it has tipped it).
  A body that asks for it keeps to the mesher's rules, as this one does: nothing thinner than two cells, and no edge between about 15 and 55 degrees
  (an edge is well over 55, or a blend of 4 cm of radius and more, or a tangent). With them the mesh has no vertex 4 mm off the field and under 0.4 %
  of its triangles (`tests/carvis-hyper.test.ts`; `HYPERMESH=1 npx vitest run tests/probes/hyper-mesh-probe.test.ts` prints both meshers' figures and
  where the strays are). It costs about twice the field evaluations of surface nets, a second a body at the high quality's cell.
- **The voice** (`taccolaSound`, `tests/audio-taccola.test.ts`, previews by `sandbox/audio/lab/taccola-previews.ts`): a 6.4 L V12 fires every 60 degrees,
  and through one merged pipe its two banks sum to a pure 6th-order train, a smooth and anonymous note. `exhaustSystem: 'twin'` gives each bank, an
  inline six, its own pipe to its own pair of tailpipes, with straight-through mufflers and almost nothing sent back from the open ends: the two
  banks differ by a short delay and by their share at the listener, so the 3rd, 9th and 15th orders of one bank stand 13-18, 8-12 and 7-9 dB under
  the 6th through the middle of the revs (two sixes singing together) and fade into one howl towards the limiter, and with no reflections to ripple
  it the note rises 1.6 dB every 1000 rpm from 4000 to 10,600 rpm with no step down. `induction` is the airbox's own note from the scoop over the
  driver's head, on the crank's orders and timed to add to the exhaust, 18 dB louder in the cockpit than outside; `loudnessDb` trims the loudness
  target of a big engine measured over its own revs (-3: without it it peaks over full scale flat out). An upshift is the gearbox's 50 ms, every
  downshift is blipped, and a lift-off has one backfire or none. Twelve cylinders shake the block a quarter as much as fewer do, for any engine of
  twelve.
- **The semi-slick** (`semiSlick` in `src/cars/index.ts`, `TireSpec.slick: 0.5`): the road-legal track tyre a hypercar leaves the factory on, half way
  between a road tyre and a racing slick in everything. `slick` was 0 or 1 on every car before it; at 0.5 every number of its table of surfaces is
  the mean of the road tyre's and the slick's (`src/physics/surfaces.ts`), and paved ground, packed snow and ice are the same objects for it as for
  every tyre. Its mu is 1.255 at the front and 1.30 at the rear (the rear tyre a quarter wider, sized for nearly twice the load), an eighth over
  every road car's and a quarter under every racing car's (`tests/slicks.test.ts` has it in both orderings); it holds 81 % of that cold, at the air's
  24 C (a road tyre 90, a slick 75), 69 % on a wet road and 59 % in standing water (the Vanta GT's road tyre 75 and 66), and on grass, dirt and
  gravel it is under every road car and well over the LMP-X. Each axle has its own thermal size, so a dry lap runs the fronts at 85-91 C and the
  rears at 86-91, their optimum.
- **The active wing** is `AeroSpec.straightMode` on a road car, by the Volta's rule as it stands (open on a straight taken flat out, shut at once
  for a lift, the brakes or a turn of the wheel; the AI knows it as it knows the Volta's). Corner mode: 2.37 m^2 of downforce area, 39 % of it at
  the front, and a CdA of 1.08; straight mode a fifth less drag and 44 % less downforce, 36 % of it at the front: 384 km/h flat out in seventh at
  10,200 rpm, just past the power peak, and 352 with the wing fixed up. The downforce sits behind the centre of gravity in both modes (40 % of the
  weight is on the front axle): with 42 % of it at the front the car held a little more at 250 km/h, but flat out in a fast bend without the aids
  the tail came round, and a lift at 200 km/h in standing water spun it.
- **The tune:** 60 % of the weight on the driven axle and a first gear to 120 km/h (the rear tyres run 12 % faster than the road under the
  traction control, and a shorter first changed up before 100): 0-100 km/h in 2.88 s, the rear tyres' limit, 200 in 6.1 s and 300 in 12.6 s. A
  differential that is nearly open until the engine pulls hard (15 Nm of preload, 8 % of the drive): locked harder, the inside rear wheel pushed
  the car straight on and it drifted 25-32 degrees flat out in a bend on the traction control alone, where now it holds 9-13. Brakes 72 % to the
  front, so the front tyres and ABS are the limit at any speed: 27.1 m from 100 km/h, 2.3 g from 300, and a stop with the wheels locked ploughs
  straight on. It holds 1.30 g on the skidpad, 1.44 g at 150 km/h, 1.62 at 200 and 1.80 at 250, where 714 kg press it down (the Vanta GT 1.08 and
  1.13, the LMP-X 1.92 and 3.02). With the Standard aids it holds its line flat out in a bend (6 degrees of body slip where the Vanta GT drifts
  18-26); without the traction control it steps out under power in second and third over a quarter of a second and more, and a lift turns it in
  6-7 degrees. A nitro shot, the ordinary bottle, held from rest takes 100 in 2.3 s and 200 in 4.4 s.
- **Nose radiators** (`EngineSpec.noseRadiators`): a mid-engined car loses no engine power to a nose hit in `mechanicalProfile`, its radiators
  being in its side pods; one cooled through its nose, the outlets in its hood, does. The Taccola alone has the field (see the table of what a
  hit can take, above).
- **On a lap** (`tests/taccola.test.ts`, the AI drivers): 9-15 % quicker than the Vanta GT on the four road circuits in the dry and 5-9 % in a
  storm, 7-16 % behind the LMP-X in the dry and 10-17 % in a storm, and on the studded tyres of Isvik level with the LMP-X.

## Driving aids: the driving line and the braking assist

Two aids live above the physics, per human (Settings: `assists` for player 1 and `assists2` for player 2, both `PlayerAssists`: the car's six aids that the
physics reads, plus `line` and `brakeAssist`). They share one source, the speed the AI's racing line asks of the player's own car:

```
computeRacingLine + ProfileJob ─► DrivingGuide (src/ai/guide.ts) ─┬─► DriverAids (src/game/driveraids.ts) ─► BrakeAssist ─► CarControls (brake, lifted throttle) ─► HudState.brakeAssist
 (src/ai/racing-line.ts)          line (dry, wet), speeds, brake     │      finds the car on the track          (src/core/aids.ts)
                                  model, refresh for rain and damage  └─► DrivingLine (src/render/drivingLine.ts): the ribbon, coloured by lineUrgency (src/core/aids.ts)
```

- **The numbers are pure** (`src/core/aids.ts`, tests/aids.test.ts): `neededDecel` and `lineUrgency` (the deceleration that brings the car to the line's speed
  by a point, over what the car brakes at), `lineColor`, `lineFade`, `brakeDemand` and the `BrakeAssist` pedal (smoothed: quick to rise, slow to fall; it
  only adds to the driver's pedal, and lifts the throttle as the car goes over the line's speed), and the presets (`ASSIST_PRESETS`, Pro / Standard / Beginner).
- **The guide** (`src/ai/guide.ts`) takes the AI's racing line and speed profile for the player's car (a driver's share of the grip, 0.84, and of the brakes,
  0.8) and the water on the road. A change in the water (or in the car's damage) is worked out in slices of a few hundred microseconds by `ProfileJob` (the profile
  of the AI, in the same arithmetic, resumable) and the old speeds blend into the new over 1.5 s; the line moves from the dry racing line to the wet one over 2 s.
  `DriverAids` (`src/game/driveraids.ts`) is what the game updates every frame: it keeps the guide current, finds the car on the track and runs the assist.
  It runs headless, so tests/probes/brake-assist.test.ts drives a car round every circuit with the same code.
- **The ribbon** (`src/render/drivingLine.ts`) is one transparent mesh per human, a window of up to 164 rows of 2 m rewritten every frame from tables made when
  it was built (12 KB, microseconds of CPU). It lies 2.5 cm over the road at the point of each vertex, with a polygon offset, no depth write and no lighting;
  its colours are divided by the scene's exposure so that the grade gives the same line at noon and at night; and where it covers the road it pulls the
  wet-road reflection flag (the alpha of the scene buffer) towards "not glossy". Its program is built with the rest of the scene: the mesh is made before
  `warmUp`, hidden when the setting is off, so switching the line on in the middle of a race builds nothing.
- **Which view draws it:** a human's line sits on a camera layer of its own (`LINE_LAYERS`), and the game turns that layer on for the camera of that seat only.
  So in a split screen each view shows its own driver's line, and the mirrors, the shadow cameras and nothing else see any. Whether it is drawn at all
  (`paintLines()` in game.ts) follows the setting, the camera mode (`lineShownIn`: chase, far chase, hood, bumper, cockpit), the HUD (the photo mode hides it)
  and the phase (not in a replay or behind the results). The attract race behind the menus has no drivers, so no line.
- **Records and results do not know about the aids:** a lap set with the braking assist or the line counts like any other.

## Nitro

Every car has two shots a lap (`src/core/nitro.ts`: `NitroTank`, pure; `NITRO_PER_LAP`, `NITRO_SECONDS`, `NITRO_POWER`, `NITRO_THRUST_G`).

```
InputFrame.nitro (E / B) ─┐                                  ┌─► Vehicle.nitro: torque x (1 + NITRO_POWER), a push along the car, both x throttle;
AIDriver.wantNitro ───────┴─► NitroTank.fire ─► .level 0..1 ─┤   with EngineSpec.electric (the Volta) its motor's torque instead (src/physics/vehicle.ts)
session crossings ─► NitroTank.update (a new lap fills it)   │   ─► VehicleState.nitro ─► flames (effects.ts; none for an electric boost), FOV (cameraRig.ts), replay,
                                                             │      the voice (CTL.NITRO: the Volta's MGU-K whine), the endplate LEDs and the yoke's electric bar (carvis)
                                                             └─► HudState.nitro ─► the NITRO gauge (src/ui/hud/nitro.ts)
```

- **The game** (`game.ts`) keeps one tank per `RaceCar`, updates it every frame with the car's line crossings (a count above any seen before is a
  new lap; backing over the line and across it again fills nothing) and puts its level on the physics. A reset to the track puts a burning shot out.
  The press that closes the pause menu does not fire one. With `Settings.nitro` off (Settings, Gameplay) every tank is updated as not running, so
  none is ever ready (a press and the AI fire nothing, a burning shot goes out), and the HUD gets no gauge; B and E stay unbound.
- **The AI** (`src/ai/driver.ts`) is told `nitroReady` / `nitroOn` and asks with `wantNitro`: flat out on the road, above a speed (higher in the wet
  and on snow, where the extra torque spins a driven axle in the low gears), with no corner it would have to brake for within the reach of the boosted
  car (`straightAhead`), no car alongside and none ahead in its lane within 150 m (`nitroClear`), after a short delay of its own. The speed profile is
  capped by the car's own power, so while a shot burns, and after it until the car is back down to the profile, the driver's target speed is what the
  corners ahead and its brakes allow (`cornerBrakeSpeed`, aquaplaning included); the traffic caps still apply. Its random draws come from a stream of
  their own, so a driver without nitro (the tests, the guide, a dev autopilot) behaves exactly as before.
- **An electric nitro** (`EngineSpec.electric`, the Volta's MGU-K): the same tank, shots and gauge, but a shot is the motor's torque through the gearbox
  instead of the extra engine torque and the bottle's push, it throws no flame, and the engine voice hears it through `CTL.NITRO`; see the Volta above.

## Rules for everyone

- Conventions are in the header of `src/core/contracts.ts`. **+Z forward, +X left, +Y up.**
- Stay inside your paths. Do not touch `package.json`, configs, or other owners' files. If you need
  a contract change or a new dependency, say so in your final report — do not do it yourself.
  Installed: `three` (0.186), `postprocessing`, `n8ao`, `vite`, `vitest`, `typescript`, `playwright-core`.
  Three.js addons import as `three/addons/...` (e.g. `three/addons/csm/CSM.js`).
- Do not run git commands that change state (no commit, checkout, stash, reset). The lead commits.
- Strict TypeScript. `npx tsc --noEmit` must show no errors in your paths (ignore others').
- No allocations in per-frame / per-substep hot paths (reuse vectors; no closures in loops).
- Assets: only CC0 sources — Poly Haven (`api.polyhaven.com`, `dl.polyhaven.org`) and ambientCG.
  Prefer 1k–2k JPG/PNG. Your area's total under 40 MB. Record each asset in
  `public/assets/<owner>/CREDITS.md`. Everything must also *work* (degraded) if an asset fails.
- Fonts: self-host OFL fonts in `public/assets/ui/fonts/`.
- Everything must run with `npm run dev` (Vite, port 5199) and `npm run build`.

## Seeing your work

A dev server runs at `http://127.0.0.1:5199` (if it is down: `npx vite --port 5199 --strictPort`
in the background). Screenshot any page headlessly with the real GPU:

```
node scripts/shot.mjs sandbox/track.html --out shots/track-01.png --ready --wait 1500
node scripts/shot.mjs sandbox/car.html --out shots/car.png --ready --eval "window.__STATS__"
```

Set `window.__READY__ = true` when your page has finished loading. Then **look at the PNG**
(read the image file) and iterate until it is genuinely beautiful. `shots/` is gitignored.
