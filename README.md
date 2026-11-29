# Office Hours

A browser game about internal communications, employee experience and behaviour change.

You run employee experience for the Meridian, a 14-floor office tower. You can't tell anyone what to do. You catch people at the moment that matters, and build up a set of upgrades drawn from a real behaviour change model until the right thing becomes a habit.

## Play it

Open `index.html` in any modern browser. There is no build step, no install and no sign-in. It works by double-clicking the file, or from any static host such as GitHub Pages.

It is tuned first for a laptop on a projector, and also works on landscape phones. Touch and mouse both work.

**Keys (desktop):** `1` to `5` pick a tool, `Space` pauses, `Esc` cancels, `F` changes speed.

## How it plays

This build is a playable slice of Floor 4, designed for a presentation.

1. **Meet Sam.** One person, one desk. Sam walks off with their screen unlocked, you tap them, they go back and lock it. That's the whole game in 20 seconds.
2. **Sam's pod.** Five more people. Every catch knocks their **resistance** down. At zero, they've made it a habit and lock up by themselves for good.
3. **Your first upgrade.** Fill the bar and pick one of three cards, one from each family of the Elephant, Rider, Path behaviour model:
   - **Direct the Rider:** clear, timely information (Longer warning, Ripple nudge, Morning briefing, Phish radar).
   - **Motivate the Elephant:** feelings and belonging (Cyber Champion, Shout-outs, Hot streak, Good peer pressure).
   - **Shape the Path:** make the right thing easy (Desk poster, Auto-lock, Call filter, Meeting-free mornings).
4. **The whole floor.** Sixteen people, 09:30 to 17:30. Get 11 to Habit. Threats arrive through the day: phishing waves, time-wasting sales calls, strangers looking for an unlocked screen, and at 15:00 the boss, Gavin, who has never locked a screen in his life.
5. **The end of the day.** Your result, your build, the standout moment, one thing to try next, and a concept for real-world quests.

Two stars for reaching 11, three for converting Gavin too. Security falling to zero ends the day early.

**Presenter mode** (tick it on the start screen) plays the same run every time. `N` skips to the next moment, `Space` pauses, `1` `2` `3` pick a card and `F` changes speed.

Floors 14, 9 and G appear in the tower as coming soon.

## Project layout

```
index.html      page shell and screens
style.css       interface styles
js/util.js      helpers: seeded random numbers, pathfinding, storage
js/data.js      tuning values, maps, personalities and the four floors
js/sim.js       the simulation: routines, moments, resistance, upgrades, threats, the boss
js/render.js    everything drawn on the canvas
js/ui.js        HUD, coaching beats, upgrade picker, banners, screens, input
js/main.js      start-up and the game loop
design/         the game brief
```

Most balancing lives in `js/data.js`: damage and timing in `CFG`, resistance by personality in `RES`, the upgrade cards in `CARDS`, and the day's schedule of threats in `SLICE`.

## Notes

- Fonts load from Google Fonts. Offline, the game falls back to system fonts and still plays.
- All art is drawn in code on a canvas. There are no image files.
