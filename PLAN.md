# Backroad Bandits (working title): game plan

A cel-shaded arcade racer with sloppy, loud, quick classic 4x4s, racing the clock on rural backroads where anything can wander into the road.

The playable look-and-feel preview is `preview/index.html`. Open it in a browser; it loads three.js from cdnjs.

## Pillars
- **Sloppy and loud:** soft springs, big body roll, tails that step out, hard launches, a growling exhaust with backfire pops.
- **Cartoon garage look:** three-step cel shading, thick ink outlines, comic shouts and speed lines, a sunny 1970s palette.
- **The road is alive:** scripted and random hazards on every route.
- **Beat the clock:** short point-to-point time trials.

## Structure
- Missions are grouped into rounds of four. Each mission features one truck, one route and a fixed time limit; checkpoints add a few seconds back.
- Clearing every mission in a round unlocks the next. Time to spare earns up to three stars, which unlock paint and bonus trucks.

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

## Open questions
1. Is the time limit per mission, or one clock across the whole round?
2. Landscape or portrait?
3. Pure time trials, or AI rivals too?
4. Cosmetic damage only, or damage that affects handling?
5. Handling feel after trying the preview: more slide, less, or right?
6. Keep the working title?
