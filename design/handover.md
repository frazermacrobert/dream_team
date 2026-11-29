# Office Hours: handover for the planning pivot

This file hands the project to a new working session. Read all of it before changing code. Where something here is unclear, ask rather than guess.

## 1. What this is for

Office Hours is a browser game used in a pitch presentation. The pitch argues that the employee experience and e-learning industry should learn from how games studios design, test, iterate and keep players. The agency wants to lead that change. The game is the proof that this works.

- **First showing:** the presenter plays it live on a laptop and projector (1920x1080), or plays a recorded run. Then the agency team play it on their own laptops and phones.
- **Priorities:** fun within seconds, clear on a big screen, and a story the presenter can talk over. Phone landscape comes second but must work.
- **Hosting:** a single static folder with no build step. It's published as a private claude.ai artifact at https://claude.ai/artifact/HLf1ME4uV5uqbvvcziRw83. Keep updating that same artifact (see section 9).

## 2. Where the project has been

1. **Version 1** (commit `d5de36b`): a full-day simulation with a five-tool toolbar, budget, attention, trust and fatigue meters, and four floors. Critique found info overload, people moving too fast, a tutorial that ran against the clock, and too many meters.
2. **Version 2** (commit `4268f15`, the current code): a Floor 4 slice. It opens zoomed on one person (Sam), then reveals a pod, then the whole floor. The core verb is tapping orange "moments". It has resistance numbers above heads, Elephant, Rider, Path upgrade cards, phishing waves, sales calls, strangers, a boss (Gavin), presenter mode and a short report.
3. **The user's verdict on version 2:**
   - It's reactive whack-a-mole: problem, tap, problem, tap.
   - The text chips for owned upgrades cluttered the phone screen. Use small icons only.
   - The zoomed-in opening felt warm. The full zoomed-out floor felt cold.

## 3. The new design: plan, then watch

The game moves from reactive to planned behaviour change, which mirrors how behaviour change projects really run: observe, diagnose, design, deploy, measure.

### The loop for one level

1. **Day one, observe (about 40 seconds).**
   - The day plays at speed with the camera zoomed in, drifting around the space, and the clock visible.
   - When an incident happens, time slows and the camera cuts to it with a one-line caption (for example "12:40. Tom leaves his screen open. A stranger notices."). A pin drops on that spot, then the day speeds up again.
   - At the end, the camera pulls back over all the pins and builds a short summary and hotspot map (for example "9 incidents, 4 by the kitchen door, 3 at lunchtime").
   - On replays, players can skip straight to planning with yesterday's pins already shown.
2. **Plan on foot (two minutes, with a visible timer).**
   - The player walks a character around the zoomed-in office. Desktop uses arrow keys or WASD, or click to walk. Touch uses tap to walk.
   - When the character is inside a hotspot or next to a placeable spot, a contextual button appears and they tap to choose and place an intervention.
   - Hotspots glow where day one's pins were, so choices are readable and not overwhelming. Placement isn't limited to hotspots.
   - Interventions cost budget.
3. **Day two, watch and act.**
   - The day replays fast with the same incident camera and a live tally against day one (for example "Screens left open: 2 vs 9").
   - Every intervention visibly fires when it works, such as a poster glowing and the person locking up. Cause and effect must always be readable.
   - The player has a few **live nudges** to fire at the right moment (tap the person as the incident starts). Some interventions grant extra or special live nudges. This keeps watching active, and the timing skill from version 2 survives here. Too many reactive tools would be unmanageable, so live nudges stay scarce and are a choice made during planning.
4. **Score.**
   - A numeric score plus 0 to 3 stars against a pass threshold, to encourage replays.
   - Budget is earned from success.
   - Then the next level, or replay with a different plan.

### Budget

- Budget carries between levels. Expensive interventions tend to be niche and very strong for one specific problem.
- Overspending means you can't afford what you need next.
- **Between levels:** a board budget pitch bonus round (the mini-game below), where a better result earns more budget.
- **At zero budget:** a shorter, harder version of the same mini-game earns a modest amount back. It must never be more rewarding than playing well, or players will go broke on purpose.

### The board pitch mini-game (build it now)

This is a classic lane shooter, as seen in mobile game adverts.

- **Controls:** the player sits at the bottom of the screen and moves left and right, firing forward automatically. The shots are sound waves or speech bubbles.
- **Enemies are objections, never people:** "Not in this budget", "Can it wait till Q3?", "Who asked for this?", "Where's the ROI?", "We tried that in 2019". Each has a health number that counts down as it's hit. Later objections have much more health.
- **Crates are evidence:** a case study, data, an employee quote. They have more health than early objections and give upgrades when broken (fire rate, damage, spread). Players have to choose between shooting objections and investing in crates, which is the core tension.
- **Optional:** the classic plus-or-times gates.
- **Length:** 45 to 60 seconds. The result converts to budget.
- **Tone:** playful and accurate about corporate life. Never punch at colleagues or board members as people.

### Interventions (a first catalogue to refine)

Each one belongs to a family from the Elephant, Rider, Path model: **Direct the Rider** (clear, timely information), **Motivate the Elephant** (feelings and belonging), **Shape the Path** (make the right thing easy). Show families by colour and icon.

| Intervention | Family | Placement | Effect | Notes |
|---|---|---|---|---|
| Poster or floor vinyl | Path | A spot | People passing are reminded at the moment of action | Cheap. Loses effect with clutter |
| Digital screen message | Rider | A screen spot | Strong but time-limited prompt, for example before lunch | Timing choice |
| Desk note to one person | Rider | A specific desk | Big effect on one high-risk person | Targeted |
| Auto-lock on a pod | Path | A desk pod | Screens in that pod cannot be left open | Expensive and very strong for one problem |
| Secure gate or door upgrade | Path | Reception | Stops tailgating | Expensive. Level 2 onwards |
| Cyber Champion's spot | Elephant | Social spot | Influences people nearby and grants special live nudges | Social |
| Recognition wall | Elephant | Social spot | People who do it right inspire others nearby | Reinforcement |
| Morning huddle | Rider | Meeting room | Boost for everyone at the start of the day | Awareness |
| Nudge pack | Rider | None | Extra live nudges for day two | Buys reactive capacity |

### Levels

- **Level 1:** one desk pod plus the kitchen, six people and one problem (unlocked screens). Small and warm, with a guaranteed first success.
- **Level 2:** adds reception and tailgating, a second problem, a tighter budget, and one expensive but strong option (the secure gate).
- **Later (only if time allows):** the full floor, phishing waves and competing priorities. Show Floors 14, 9 and G in the tower as "coming soon".

### Camera and look

- Zoomed in by default, showing about 8 to 10 tiles across, following the player's character. Pull back to the whole space only for summaries.
- Keep the existing art direction: an illustrated 2D sunset palette (deep navy, magenta, orange, gold), bold condensed italic display type (Barlow Condensed) with DM Sans for body text, chunky rounded cards, and a skyline with palms in the windows. Daylight shifts from cool morning to pink sunset.
- No grey text. Use dark ink and blue for text, with pink and orange accents.
- **Icons only for anything the player has chosen or owns.** No text chips over the play area. Names appear on hover or long-press.

## 4. Lessons to carry over

- **Information arrives in order.** Reveal meters when they first matter. Version 2's progressive HUD worked.
- **Pause the clock while teaching.** Never run a timer while the player is reading.
- **Make taps forgiving but not ambiguous.** Snap a tap to the nearest useful target within a generous radius (version 2 has `Sim.targetAt`).
- **Movement speed:** people walk at about 1.05 tiles per game minute, with 0.5 real seconds per game minute at 1x. That felt about right. A brief slow-motion at the start of each incident helped.
- **Toasts stack over the map and get ignored.** Use one short banner for big events, and the coach card for first-time explanations.
- **Large overlays block too much on phones.** Test at 844x390 every time.
- **Balance with automated players before showing anyone.** Doing nothing or spamming must lose, a sensible plan must usually win, and families should be roughly even. Version 2's Elephant cards snowballed and needed trimming, and a chain reaction once cleared eight people at once.
- **Keep fair play.** Real-world quests and rewards are fine (the end screen shows a concept card for a real-world quest). Avoid sunk-cost hooks, loot-box randomness without choice, and manufactured frustration.

## 5. The current code and what to reuse

There's no build step. Plain scripts share a global `OH` namespace, loaded in order from `index.html`: `util`, `data`, `sim`, `render`, `ui`, `main`. Opening `index.html` from disk works.

| File | Keep | Change or drop |
|---|---|---|
| `js/util.js` | Seeded random numbers, A* pathfinding, safe storage, helpers | None |
| `js/data.js` | `MAPS` (office and lobby as text grids), `ZONES`, `ARCH` personalities, `LOOK`, `FIRST` names, `FLOORS` (tower) | `CFG`, `CARDS`, `FAMILIES` and `SLICE` are version 2 specific. Replace them with level definitions, interventions, scoring and budget. Level 1 needs a new, smaller map |
| `js/sim.js` | `buildMap`, routines (`plan`, `goTo`, movement, meetings, lunch, exits), stranger logic, desk lock states | Resistance, upgrade cards and the tap-the-moment loop. Tap-the-moment becomes the live nudge |
| `js/render.js` | Static office drawing with a cache, `drawFigure` (characters, including hi-vis, tie, champion), `icon`, bubbles, speech, floating text, effects, sky and lighting, camera with fog outside the reveal | Main draw loop, overhead pills and boss bar (version 2 specific) |
| `js/ui.js` | Tower start screen, coach card, banner, pause, presenter toggle, report shell, rotate prompt | Upgrade picker, build chips (replace with icons), beats |
| `style.css` | Tokens, HUD pieces, cards, banner, report and picker styles | Remove unused pieces once replaced |

## 6. How to check your work

- **A headless balance harness in Node.** Set `global.window = {}`, `require` util, data and sim, then run bots for no plan, a random plan and a sensible plan many times. Report score, stars and pass rate.
- **Playwright with the pre-installed Chromium.** Load `file:///.../index.html`, play through with real clicks, and screenshot at 1920x1080 and 844x390. There must be no console errors.
- **Check every screen at phone size:** start, day one, summary, planning, day two, score and the mini-game.

## 7. Presenter mode

Keep presenter mode:

- a fixed random seed, so the run repeats
- `N` skips to the next beat
- `Space` pauses
- number keys pick options
- `F` changes speed

The presenter should be able to run a tight three to five minute demo of level 1 and the mini-game.

## 8. Open questions to ask the user, not guess

1. **The player character:** what should "you" look like, and do they have a name?
2. **Iteration within a level:** can the player plan again after day two (day three, and so on), or does each attempt replay the level?
3. **Scoring weights:** incidents prevented, habits formed, budget efficiency, trust.
4. **Budget rules:** the exact numbers between levels, and how often the board mini-game appears.
5. **Cosmetics:** whether stars unlock anything visible, such as office decor in the tower.

## 9. Publishing updates to the artifact

1. Copy the project into a scratchpad folder. In that copy's `index.html`, remove the `<!DOCTYPE>`, `<html>`, `<head>` and `<body>` tags, and keep `<title>Office Hours</title>` at the very top. Keep the Google Fonts link and the stylesheet link, and add `<style>:root{color-scheme:dark}</style>`.
2. Publish with the Artifact tool. Pass `url` set to the artifact link above (read it first, as the tool requires), `file_path` set to the copy, and `files` mapping `style.css` and each `js/*.js` file.
3. Browser `confirm()`, `alert()` and `prompt()` don't work inside artifacts. Build any confirmation into the page.

## 10. Git

Work on branch `ccr-3e0e4503-61lu3y`, or a branch made from it. Commit in small steps with clear messages, and push when a playable step is done.
