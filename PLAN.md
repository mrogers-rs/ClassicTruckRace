# Backroad Bandits (working title): game plan

A cel-shaded arcade racer with sloppy, loud, quick classic 4x4s, racing the clock on rural backroads where anything can wander into the road.

Files (in `public/`, published by Cloudflare Pages from `main`): `index.html` is the full-screen portrait game for phones (tilt works there over https). `plan.html` is the plan with the game embedded. Both load `game.js` and `game.css`, plus three.js r128 from cdnjs.

## Pillars
- **Loose and powerful:** low grip, huge torque, soft springs; the tail steps out under throttle.
- **Loud:** modelled cross-plane V8 (uneven firing pulses, lumpy idle, shift barks, backfire pops).
- **Cartoon garage look:** three-step cel shading, thick ink outlines, comic shouts and speed lines, a sunny 1970s palette.
- **The road is alive:** scripted and random hazards on every route.
- **Beat the clock:** short point-to-point time trials.

## Structure
- Missions are grouped into rounds of four. Each mission features one truck and one route. Each round sets its own time limit (draft: 55 / 70 / 80 / 75 s).
- Three rival trucks race each mission; you start last. Beat the limit to pass; place earns stars (1st = 3, 2nd = 2, else 1).
- Damage is cosmetic only: dents, smashed lights, flapping hood, sagging bumpers, cracked glass, smoking engine.
- Portrait orientation.

| Round | Setting | Missions | Signature chaos |
|---|---|---|---|
| 1 · County Line | Sunny farmland | Milk Run · Feed Store Dash · Late for the Fair · Beat the Rain | Cows, chickens, hay bales, slow tractor |
| 2 · Bottomland | Creeks and mud after a storm | Creek Crossing · Catfish Delivery · Bridge Out · Mudslinger | Bridge-out jumps, mud, floating outhouse, pigs |
| 3 · Ridge Run | Pine switchbacks | Sawmill Shift · Lookout Tower · Rockslide · Fog Bank | Shed logs, rockfall, elk, cattle-guard jumps |
| 4 · Harvest Moon | Night, headlights only | Combine Convoy · Corn Maze Shortcut · Crop Circles · Fireworks Finale | Combines, UFO, tractor parade, fireworks |

## Trucks (all names invented)
| Truck | Type and era | Feel |
|---|---|---|
| Halvorsen Coyote '68 | Short-wheelbase half-cab 4x4 | Light, twitchy, fastest launch |
| Dunmore Roamer '74 | Full-size two-door SUV | Big-block pull, top speed, wallows |
| Granger Sidestep '79 | Square-body stepside pickup | Tail-happy drifter |
| Stallworth Haymaker '61 | Rounded early-60s farm pickup | Slow to turn, best grip |
| Brixton Mule '66 (bonus) | Ex-military flat-fender utility | Nimble, slow, great off-road |
| Ostrander Homesteader '77 (bonus) | Wood-panel full-size wagon | Heavy, floaty |

## Controls
- **Tilt left and right:** steer. Steering softens at speed, and lateral grip is low, so the truck keeps sliding after a turn.
- **Tilt forward:** weight to the nose: sharper turn-in, looser rear. In the air: nose down.
- **Tilt back:** weight to the rear: more traction and launch, lazier steering. In the air: nose up. Landing badly costs time.
- **Gas** (right thumb) and **Brake** (left thumb; hold when stopped to reverse).
- Motion sensors are calibrated to how the phone is held at mission start, with a dead zone and sensitivity setting. iOS needs one tap to allow motion access.

## Tech
- three.js with TypeScript and Vite; phone browser first (installable, landscape), keyboard on desktop.
- Custom arcade vehicle model tuned per truck; wheel raycasts for hilly terrain later.
- Routes and hazards as data files per mission.
- Hosted on Cloudflare Pages from this repo.
- Target: 60 fps on a mid-range phone (instancing, fog-limited draw distance).

## Milestones
0. **Preview** (this): look, truck feel, hazard ideas.
1. **Vertical slice:** Round 1 Mission 1 with phone tilt, tuned handling, start and results screens.
2. **Round 1:** four missions, hazard system, checkpoints, stars, saved progress.
3. **Art and audio:** modelled trucks, outline shader, sampled engines, music.
4. **Rounds 2–4:** night driving, bonus trucks, paint shop.
5. **Polish:** menus, settings, tutorial, installable app.

## Built so far
- Three playable levels on hilly dirt roads where crests launch you: 1 Milk Run (County Line, Coyote, 62 s), 2 Creek Crossing (Bottomland: mud, fords, bridge-out jump, Roamer, 68 s), 3 Ridge Run (pine ridges, logs, boulders, elk, cattle guards, Sidestep, 74 s).
- Stars per level are saved on the device. Air control with forward/back tilt; bad landings cost time.

## Controls (changed)
- Tilt steering was too hard. Default is now a thumb slide strip (left thumb, floating centre where you touch down) with Gas and Brake stacked under the right thumb. Trucks auto-level in the air.
- Handling: grip roughly doubled and yaw response quicker, so the truck goes where you point it. The loose look is now cosmetic: soft body roll, deep squat and dive, and a springy tail-out drift angle with countersteer, tyre smoke and squeal that the physics ignore.
- Staying on the road at speed: trucks no longer spin in the air and touch down pointing where they are travelling; the camera looks further ahead and sits higher as speed rises; steering lag halved; roads run straight through every jump (bends faded out of jump zones, never sharpened elsewhere). Tilt remains an opt-in checkbox in the garage.

## Decisions so far
- Time limits vary by round. Portrait. Rivals on the road. Cosmetic damage. Looser, more powerful handling. Realistic V8 rumble. Dirt roads and very hilly terrain with lots of air.

## Open questions
1. Is the slide loose enough? Is 22 degrees of tilt for full lock right?
2. Three rivals, polite or aggressive?
3. Stars by place or by time left?
4. Keep the working title?
