# Office Hours

A browser game about behaviour change at work, made for a pitch about bringing games-studio thinking to employee experience.

You can't make anyone do anything. You can watch how a day really goes, change the office around people, and see whether it works.

## Play it

Open `index.html` in any modern browser. There's no build step, no install and no sign-in. It works by double-clicking the file, or from any static host.

It's tuned first for a laptop on a projector at 1920x1080, and also works on phones in landscape. Touch and mouse both work.

## How it plays

Level 1 is Floor 4, Product and Design: one desk pod, the kitchen and six people who should lock their screens when they leave their desks. The whole office is always on one screen, with a panel beside or below it for anything you need to read.

1. **Day one: just watch.** The day runs as a time-lapse. When someone walks off with their screen open, time slows, the panel captions it and a pin drops. At the end you get a summary: how many, where, and who.
2. **Day two, in three rounds: morning, lunch and afternoon.** Before each round you build, then you watch the round play out.
   - **Build.** Tap a **+** spot (or a desk) and a ring of options appears. Tap an option to see what it does, and tap again to place it. Zoë walks over to set it up. The panel shows what went wrong in this part of day one, so you can plan for it.
   - **Interventions** come in three families from the Elephant, Rider, Path model, shown by colour: Rider (blue: screen message for one round, desk note, team huddle, nudge pack), Elephant (pink: Champion's spot, recognition wall) and Path (orange: posters, auto-lock).
   - **Coins.** You start with 60. Every save pays out: an intervention that works, a nudge that lands, a new habit. Spend coins between rounds.
   - **Live nudges.** Tap anyone who walks off with an orange screen in the moment. You have two charges, and they refill over time.
3. **Results.** Stars for fewer open screens than day one and for habits formed, round by round. If you pass, unspent coins earn a bonus before the reward is added. Then play a new day, or pitch to the board.
4. **The board pitch.** A lane shooter. Answer objections ("Where's the ROI?") before they reach you, and break evidence crates (case study, data, employee quote) for upgrades. The result becomes budget for the next level. If you fail and you're nearly out of coins, a shorter and harder emergency pitch earns a little back, never as much as playing well.

Replays rotate through six hand-checked days, so the pins and people move about. Presenter mode always plays the first one.

Floors 14, 9 and G appear in the tower as coming soon. Level 2 (reception and tailgating) is next.

**Presenter mode** (tick it on the start screen): `N` moves to the next step (starts the day, skips to the end of a round, starts the next round), `Space` pauses, number keys pick ring options and buttons, `F` changes speed.

## Project layout

```
index.html      page shell and screens
style.css       interface styles
js/util.js      helpers: seeded random numbers, pathfinding, storage
js/data.js      tuning, effect sizes, the map, people, interventions and levels
js/sim.js       the day: itinerary, the decision model, scoring, the live day
js/render.js    everything drawn on the canvas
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

- Fonts load from Google Fonts. Offline, the game falls back to system fonts and still plays.
- All art is drawn in code on a canvas. There are no image files.
