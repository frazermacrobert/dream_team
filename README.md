# Office Hours

A browser game about behaviour change at work, made for a pitch about bringing games-studio thinking to employee experience.

You can't make anyone do anything. You can watch how a day really goes, change the office around people, and see whether it works.

## Play it

Open `index.html` in any modern browser. There's no build step, no install and no sign-in. It works by double-clicking the file, or from any static host.

It's tuned first for a laptop on a projector at 1920x1080, and also works on phones in landscape. Touch and mouse both work.

## How it plays

Level 1 is Floor 4, Product and Design: one desk pod, the kitchen and six people who should lock their screens when they leave their desks.

1. **Day one: watch.** The day runs fast. When someone walks off with their screen open, time slows, the camera cuts to them, a caption says what happened and a pin drops. At the end, the camera pulls back over the pins and summarises where and when it went wrong.
2. **Plan on foot.** Walk Zoë round the office with the arrow keys or WASD, or tap where to go. Stand on a **+** spot to place an intervention. Each one belongs to a family from the Elephant, Rider, Path model:
   - **Direct the Rider** (blue): clear, timely information. Screen message (pick morning, before lunch or afternoon), desk note, morning huddle, nudge pack.
   - **Motivate the Elephant** (pink): Champion's spot (Jordan wins people round and gives you a Champion nudge that builds habits), recognition wall.
   - **Shape the Path** (orange): posters (they crowd each other out), auto-lock for one pod (no incidents there, but nobody learns the habit).
   You have a budget and two minutes. Every extra poster, note or screen weakens the others a little, so scattering them everywhere doesn't work.
3. **Day two: watch and act.** The same day replays with your plan live. Each intervention visibly fires when it works. A tally compares open screens with day one. If someone still walks off with an orange screen, tap them in the moment to use one of your scarce live nudges.
4. **Score.** Incidents prevented and habits formed, against stars. If you pass, unspent budget earns interest before the reward is added. Then either **adjust the plan** for another day (habits stick, information fades) or **pitch to the board**.
5. **The board pitch.** A lane shooter. Answer objections ("Where's the ROI?") before they reach you, and break evidence crates (case study, data, employee quote) for upgrades. The result becomes budget for the next level. If you run out of budget, a shorter and harder emergency pitch earns a little back, never as much as playing well.

Floors 14, 9 and G appear in the tower as coming soon. Level 2 (reception and tailgating) is next.

**Presenter mode** (tick it on the start screen) always plays the same run. `N` skips to the next beat, `Space` pauses, number keys choose options, `F` changes speed.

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
node tools/balance.js 40       # no plan, spam, random, sensible, best and single-family plans over 40 seeds
node tools/pitchbots.js        # board pitch payouts by play style
node tools/timing.js           # real seconds for day one and day two
node tools/consistency.js      # the drawn day matches the evaluator
node tools/smoke.js 1920 1080  # plays through in Chromium with real clicks, saves screenshots, reports console errors
node tools/smoke.js 844 390
```

Most balancing lives in `js/data.js`: timing and scoring in `CFG`, effect sizes in `FX`, personalities in `ARCH`, and costs in `INTERVENTIONS`.

## Notes

- Fonts load from Google Fonts. Offline, the game falls back to system fonts and still plays.
- All art is drawn in code on a canvas. There are no image files.
