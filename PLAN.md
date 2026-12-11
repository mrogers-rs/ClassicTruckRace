# Backroad Bandits (working title): full game plan

A portrait-mode arcade racer for phones: loud, loose-looking but tight-handling classic 4x4s racing rivals and the clock on wild rural roads, with big air, weather and a stadium finale. The plan page with the game embedded is `public/plan.html`; the game is live at classictruckrace.pages.dev (Cloudflare Pages from `main`).

## Story
Gran Halvorsen runs the last independent haulage yard in Cutbank County. You are her grandkid, the least reliable driver on the payroll. Sterling Freight (owner Royce Sterling) wants the county haulage contract, which goes to whoever proves they can deliver anything, anywhere, on time.
- Every level is a delivery with a reason for the deadline.
- Gran talks on the CB during levels; a two- or three-panel comic intro before each level.
- The rivals are Sterling's named drivers and get meaner as the story goes on.
- Finale: the Thunder Bowl stadium show, you against Royce for the contract.

## Rounds (15 road levels + 3 stadium races, 18 in all)
| Round | Terrain | Levels | Light and weather |
|---|---|---|---|
| 1 · County Line | Rolling farm hills | Milk Run · Late for the Fair · Beat the Rain | Morning, noon haze, storm arriving mid-level |
| 2 · Bottomland | Creeks, mud, broken bridges | Creek Crossing · Flood Stage · Moonshine Mile | Grey, heavy rain, foggy night |
| 3 · High Country | Ridges, switchbacks, summit climb | Ridge Run · Fog Bank · Cloud Ladder | Clear, dawn fog, through cloud to a golden summit |
| 4 · The Big Drop | Savage downhill | Gravity Check · Avalanche Chute · Runaway | Bright day, snow, dusk |
| 5 · Badlands | Mesas, canyons, dunes, dry lake | Mesa Leap · Dust Devil · Dry Lake by Moonlight | Hard sun, sandstorm, moonlit night |
| 6 · Thunder Bowl | Stadium short track, steel ramps | Heat · Last Chance · Main Event | Floodlights, fireworks |

Signature levels:
- **Cloud Ladder:** hill-climb style, about 3 minutes of switchbacks with no guardrails, forest to treeline to snow; engine loses power as the air thins; climb through the cloud layer.
- **Gravity Check:** 15–25% descents; brakes heat, smoke and fade; escape ramps; a wedding cake to deliver (optional star for no hard landings).
- **Mesa Leap:** canyon gaps and launch ramps with 3–4 s of air, slow motion at the apex, ski-jump landing ramps.
- **Thunder Bowl:** six trucks, four laps, whoops, banked dirt, steel ramps with 3 s of air; stadium-spec trucks (cage, long travel, wing).

## Variety
- Surfaces: dirt, gravel, mud, wet, snow, sand, tarmac, steel ramps. Grip varies by surface and weather (wet about 85%, snow about 70%); the loose look stays.
- Weather: clear, haze, rain, storm fronts mid-level, fog, snow, sandstorm with wind.
- Time of day: dawn, noon, golden hour, dusk, night (headlights and tail lights on every truck).
- Special rules: thin air (Cloud Ladder), brake fade (descents), current (Flood Stage), wind (Dust Devil).

## Trucks (all invented)
Coyote '68 (quick launch), Roamer '74 (top speed), Sidestep '79 (gravel drifter), Haymaker '61 (the climber), Brixton Mule '66 (mud and snow), Ostrander Homesteader '77 (downhill boat), plus stadium spec of any owned truck.

## Controls (current)
Left-thumb steering strip (floating centre, gentler at speed), Gas with Brake above it under the right thumb, auto-level in the air, optional tilt steering.

## Handling (current)
Grip roughly doubled, speed-sensitive steering, short steering lag, no spin in the air, landings aligned with travel. The loose look is cosmetic: body roll, squat and dive, a springy tail-out drift angle with countersteer, dust and squeal. Roads run straight through jumps.

## Tech
- **Road engine 2.0:** roads as 3D paths instead of z-only curves, so hairpins, steep descents, built ramps and closed laps work; terrain in chunks for long levels.
- **Level files:** path, heights, jumps, surface, hazards, weather, time of day and story lines as data.
- **Weather and light system, jump system (ramps sized from speed, air camera, slow motion, missed-gap resets), story layer.**
- Same platform: phone browser, three.js r128, Cloudflare Pages from this repo.

## Milestones
All built and live. Level data lives in `public/levels.js`; the engine is `public/game.js`. Time limits were set from an autopilot run on every level (about 15% slower than the bot's time).
0. Feel: three levels, handling, rivals, damage, V8, thumb steering.
1. Road engine 2.0 with the current levels ported, plus a test hairpin.
2. Big air: jump system and Mesa Leap.
3. Weather and light: Beat the Rain and Moonshine Mile.
4. Up and down: Cloud Ladder and Gravity Check.
5. Thunder Bowl stadium round.
6. Story layer, remaining levels, new trucks, difficulty pass.

## Open questions
1. 15 road levels plus 3 stadium races (18 in all): right size?
2. Light comedy tone as sketched?
3. Cloud Ladder about 3 minutes?
4. Stadium only as finale, or also an early bonus?
5. Build order: road engine, then Mesa Leap?
