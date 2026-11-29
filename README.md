# Office Hours

A browser game about internal communications, employee experience and behaviour change.

You run employee experience for the Meridian, a 14-floor office tower. You can't tell anyone what to do. You can only change what happens around them: send a broadcast, put up a poster, send in a trusted colleague, nudge someone at the right moment, or thank someone who got it right. Then you watch what they actually do.

## Play it

Open `index.html` in any modern browser. There is no build step, no install and no sign-in. It works by double-clicking the file, or from any static host such as GitHub Pages.

It is designed for landscape phones first and scales up to laptops and desktops. Touch and mouse both work.

**Keys (desktop):** `1` to `5` pick a tool, `Space` pauses, `Esc` cancels, `F` changes speed.

## The floors

| Floor | Behaviour | What it teaches | Tools |
|---|---|---|---|
| G, The Lobby | Show your pass at the security gates | Awareness alone changes little. Timing beats volume. (Guided induction.) | Broadcast, Nudge |
| 4, Product and Design | Lock your screen when you leave your desk | Context matters. Reminders work best where the behaviour happens. Thanks make habits stick. | + Poster, Recognise |
| 9, Finance and Operations | Report phishing emails instead of clicking | Prepare people before the moment. Colleagues are more trusted than email. | + Champion |
| 14, Sales and Leadership | Both: lock screens and report phishing | Low trust and busy diaries. Loud messages backfire. Everything at once. | All five |

Clearing a floor unlocks the next one and, on Floor 9, a new tool. Each floor is rated out of three stars. Progress is saved in the browser.

## How the simulation works

Every person has a name, a department, a personality and a few hidden traits (attention, trust, busyness, habit strength and social influence). They arrive at different times, work, go for coffee, attend meetings, take lunch and go home. Personalities include heads-down workers, connectors, sceptics, curious types, stretched people and new starters, with a daily mood on top so nobody is perfectly predictable.

People move along a ladder: **Unaware, Aware, Understands, Tries, Habit**. The coloured ring under each person shows where they are. A filled ring means they are currently doing the behaviour.

Behaviour happens at real moments: standing up from a desk, a phishing email landing, walking through the gates. Whether they do the right thing depends on where they are on the ladder, whether they're rushing, whether a reminder is nearby and how worn out they are by messages. Getting it right moves them up. Getting it wrong while they're still trying can knock them back down.

The five tools each work differently:

- **Broadcast** reaches everyone in the office, but busy people only skim it and it can only build awareness. Sending two close together costs trust.
- **Poster** sits in one spot all day. It works on people walking past and reminds them at the moment of action, but it gets stale and too many look like clutter.
- **Champion** sends Jordan to chat with people nearby. Strongest where people gather. People Jordan wins over can pass it on.
- **Nudge** targets one person. It's powerful at the right moment (someone just walked away from an open screen) and wasted on someone in a meeting. Nudge the same person too often and it feels like nagging.
- **Recognise** thanks someone who just got it right. It helps the habit stick and colleagues nearby notice.

Budget limits how much you can do. Attention is how much headspace people have left. Trust is how much they believe you. Communication fatigue builds with every message and makes everything weaker.

At the end of the day, a report shows how many people adopted the behaviour, who you influenced, trust, fatigue and budget, with a short analysis of what worked, what didn't and one thing to try next time.

## Project layout

```
index.html      page shell and screens
style.css       interface styles
js/util.js      helpers: seeded random numbers, pathfinding, storage
js/data.js      tuning values, maps, personalities and the four floors
js/sim.js       the simulation: routines, behaviour, tools, end-of-day analysis
js/render.js    everything drawn on the canvas
js/ui.js        HUD, toolbar, person panel, induction, screens, input
js/main.js      start-up and the game loop
design/         the game brief
```

Most balancing lives in `js/data.js`: tool costs and cooldowns in `CFG.TOOLS`, the starting mix of people and states per floor, budgets, starting trust, targets and the `ease` multiplier per floor.

## Notes

- Fonts load from Google Fonts. Offline, the game falls back to system fonts and still plays.
- All art is drawn in code on a canvas. There are no image files.
