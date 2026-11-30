# Office Hours

A browser game about behaviour change at work, made for a pitch about bringing games-studio thinking to employee experience.

You can't make anyone do anything. You can watch how a day really goes, change the office around people, and see whether it works.

## Play it

Open `index.html` in any modern browser. There's no build step, no install and no sign-in. It works by double-clicking the file, or from any static host.

It's tuned first for a laptop on a projector at 1920x1080, and also works on phones in landscape. Touch and mouse both work.

## How it plays

Level 1 is Floor 4, Product and Design: a small office slice (kitchen nook, one desk pod, a meeting booth) seen from a tilted three-quarter view, floating against the skyline. Six people should lock their screens when they leave their desks. A panel beside or below the office holds everything you need to read, so nothing covers the board.

1. **Cold open (about 20 seconds).** The camera starts close on one person, who walks off with their screen open. A hand says tap. You tap, they go back and lock it, a coin pops, and the camera pulls out to the whole floor.
2. **Day one: just watch (about 25 seconds).** A time-lapse of a normal day. When someone leaves their screen open, time slows, the panel captions it and a pin drops. The summary shows how many, where and who.
3. **Day two, in three rounds that get harder.** Each round has a twist you see coming:
   - Morning: a fresh start, so people are a little more careful.
   - Lunch: pizza arrives in the kitchen and nearly everyone gets up at once.
   - Afternoon: a 4pm deadline, so everyone rushes.

   Before each round you **build**: tap a **+** spot (or a desk) and a ring of options appears. Highlighting an option lights up who it would reach. Tap again to place it. Personality icons on each desk show who you're dealing with. New tools arrive one set per round. Stars from earlier plays unlock them from the start.

   **Red herrings.** Every kind of spot also offers an idea that sounds sensible, is popular in real organisations, and backfires: a hacker warning poster (fear without an easy fix), an open-screen fine (a fine turns a norm into a price, and blocks habits), a wall of shame (people pull away) and compulsory e-learning (they already knew; it costs the most). They look as convincing as everything else in the ring. When one backfires, the person says why, the item flashes red, and the results count what it cost.

   During the round, every save pays coins. You get **one nudge a round**: tap someone who walks off with an orange screen. The plan has to do the work.
4. **Results.** Stars for fewer open screens than day one and for habits formed, round by round. If you pass, unspent coins earn a bonus. People who made it a habit appear on the habit board on the office wall, and they stay there on your next play, with a head start.
5. **The board pitch.** A lane shooter. Answer objections before they reach you, and break evidence crates for upgrades. The result becomes budget for the next level.

Replays rotate through six hand-checked days, so the pins and people move about. Presenter mode always plays the first one.

Floors 14, 9 and G appear in the tower as coming soon. Level 2 (reception and tailgating) is next.

**Sound** is on by default and starts with your first click. The speaker button (or `M`) mutes it.

**Presenter mode** (tick it on the start screen): `N` moves to the next step (starts the day, skips to the end of a round, starts the next round), `Space` pauses, number keys pick ring options and buttons, `F` changes speed.

**Zoom**: pinch, scroll or use a trackpad to look closer, drag to look around, double-tap or double-click to reset.

**Slow motion**: the turtle button (or `T`) slows everyone to a stroll, so you can follow who goes where. The panel keeps a short feed of what just happened, newest first, so two things in quick succession are both readable. While building, desks carry their owner's name, and the panel lists who left screens open at this time of day last time; tap a name to go to their desk.

## Project layout

```
index.html      page shell and screens
style.css       interface styles
js/util.js      helpers: seeded random numbers, pathfinding, storage
js/data.js      tuning, effect sizes, the map, people, interventions and levels
js/sim.js       the day: itinerary, the decision model, scoring, the live day
js/scene.js     the office in 2D, a tilted three-quarter view (the fallback without WebGL)
js/scene3d.js   the office in low-poly 3D (WebGL), plus the shape of the day; same interface as scene.js
js/three.min.js three.js r128 (MIT), hosted locally
js/audio.js     sound, synthesised with Web Audio (effects, room tone, a soft chord bed)
js/render.js    the game layer on top: pins, markers, effects, speech, plus shared drawing helpers
js/pitch.js     the board pitch mini-game
js/ui.js        the flow of a level, HUD, planning on foot, screens, input
js/main.js      start-up and the game loop
tools/          balance bots and browser checks (Node)
design/         the brief and the handover
```

## How the simulation works

Each level has a fixed itinerary (who leaves their desk, when and where to) and fixed dice rolls. Whether someone locks up depends only on their personality, the moment (lunch, rushing to a meeting) and your plan. So the same day replays exactly, and differences between day one and day two are caused by what you changed.

`Sim.evaluate` runs that decision model without drawing anything, which is what the balance bots use. `tools/consistency.js` checks that the drawn day and the evaluator agree.

## Checking balance and screens

```
node tools/balance.js 40       # round-by-round bots: no plan, spam, random, sensible, best and single-family
node tools/pitchbots.js        # board pitch payouts by play style
node tools/seeds.js            # finds good days for the replay pool, with real-time lengths
node tools/consistency.js      # the drawn day matches the evaluator
node tools/smoke.js 1920 1080  # plays through in Chromium with real clicks, saves screenshots, reports console errors
node tools/smoke.js 844 390
```

Most balancing lives in `js/data.js`: timing and scoring in `CFG`, effect sizes in `FX`, personalities in `ARCH`, and costs in `INTERVENTIONS`.

## Notes

- The office is drawn in 3D with WebGL, underneath a 2D canvas that carries the game layer (pins, markers, speech, taps). Without WebGL, or with `?flat` in the address, the 2D diorama draws it instead. On a slow machine the 3D picture steps down by itself (sharpness, then soft shadows, then shadows).
- The board pitch happens in a 3D boardroom in the same style. A perspective camera looks down the table, so the pitch's lanes stay straight and the game layer draws objections and answers on top. The board cheers when you answer an objection and winces when one gets through.
- After day two, the room splits in two: day one's shape and day two's shape draw themselves in side by side before the score.
- Every walk leaves a line on the floor: blue-violet for an ordinary walk, coral for a walk away from an open screen. Day one's shape stays faintly on the floor through day two.
- Headless test browsers render WebGL in software, which is slow. `tools/smoke.js` takes `GL=6` to draw the 3D layer every sixth frame (`FAST=1` skips day one at 1920).

- Fonts (Barlow Condensed and DM Sans, SIL Open Font License) are hosted in `fonts/`, so the look holds without a network.
- All art is made in code (canvas and three.js). There are no image files.
