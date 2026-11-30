/* OFFICE HOURS: maps, people, levels, interventions and tuning */
(function () {
  const OH = window.OH;

  // ---------- Tuning ----------
  OH.CFG = {
    WALK: 0.5,            // tiles per game minute
    WARP_FAST: 14,        // day two: game minutes per real second when nothing needs watching
    WARP_DAY1: 20,        // day one is a time-lapse you watch, so it moves a little quicker
    WARP_INCIDENT: 5,     // day one: someone walks off with their screen open
    WARP_LIVE: 2.4,       // a live nudge window is open
    WARP_SAVE: 4,         // an intervention is visibly working
    INCIDENT_SLOW: 4,     // game minutes of slow motion per day one incident
    LIVE_WINDOW: 6,       // game minutes to nudge someone who walks off
    ROUNDS: [
      { k: 'am', name: 'Morning', to: 690, twist: 'A fresh start. People are a little more careful.' },
      { k: 'lunch', name: 'Lunch', to: 840, twist: 'Pizza arrives in the kitchen at 12:30, and nearly everyone gets up at once.' },
      { k: 'pm', name: 'Afternoon', to: 1020, twist: 'A 4pm deadline. Everyone is rushing.' },
    ],
    // tools arrive one set per round; stars from earlier plays unlock them from the start
    // every kind of spot has a tempting idea that backfires (a red herring) next to the ones that work
    UNLOCK: [['poster', 'scary', 'note', 'fine'], ['champion', 'shame', 'screen'], ['huddle', 'training', 'wall', 'autolock']],
    NUDGE_MAX: 1,         // one word in someone's ear per round: the plan has to do the work
    COIN_SAVE: 4, COIN_NUDGE: 3, COIN_HABIT: 5, COIN_AUTO: 2,
    HABIT_LOCKS: 2,       // unprompted locks in a day that make it a habit
    HABIT_P: 0.94,
    PTS_PREVENTED: 100,
    PTS_HABIT: 150,
    STARS: [0.5, 0.66, 0.8], // share of the best possible score
    INTEREST_PER: 10, INTEREST_GIVE: 2, INTEREST_MAX: 10,
    REWARD: [0, 30, 45, 60], // by stars
    CLOSING_Q: 'What does day one look like in your organisation?',
  };

  OH.FAMILIES = {
    rider:    { name: 'Direct the Rider',      short: 'Rider',    col: '#2F6BFF', blurb: 'Clear, timely information' },
    elephant: { name: 'Motivate the Elephant', short: 'Elephant', col: '#FF4F8B', blurb: 'Feelings and belonging' },
    path:     { name: 'Shape the Path',        short: 'Path',     col: '#FF8A1A', blurb: 'Make the right thing easy' },
  };

  // Interventions. `slot` is the kind of spot it goes on.
  OH.INTERVENTIONS = {
    poster:   { fam: 'path', name: 'Poster', icon: 'poster', cost: 10, slot: 'wall',
                d: 'Reminds people who pass it. Posters close together crowd each other out.' },
    screen:   { fam: 'rider', name: 'Screen message', icon: 'screen', cost: 12, slot: 'screen',
                d: 'A strong prompt for everyone, for the next round only.' },
    note:     { fam: 'rider', name: 'Desk note', icon: 'note', cost: 15, slot: 'desk',
                d: 'A personal note. Big effect on one person.' },
    autolock: { fam: 'path', name: 'Auto-lock', icon: 'lock', cost: 50, slot: 'pod',
                d: 'Three desks lock themselves. No incidents there, but nobody learns the habit.' },
    champion: { fam: 'elephant', name: "Champion's spot", icon: 'champ', cost: 30, slot: 'social',
                d: 'Jordan wins round people nearby. Your nudges start building habits.' },
    wall:     { fam: 'elephant', name: 'Recognition wall', icon: 'wall', cost: 25, slot: 'social',
                d: 'Each time someone gets it right, everyone else gets a little more likely to.' },
    huddle:   { fam: 'rider', name: 'Team huddle', icon: 'huddle', cost: 20, slot: 'meeting',
                d: 'Five minutes together at the start of the round. Everyone starts sharp, then it fades.' },
    nudges:   { fam: 'rider', name: 'Nudge pack', icon: 'nudge', cost: 15, slot: null,
                d: 'One more live nudge charge for the rest of the day.' },
    // Red herrings. They look and sound as reasonable as everything else, because in real
    // organisations they are popular. Their descriptions never say they backfire; the day shows it.
    scary:    { fam: 'rider', name: 'Hacker warning', icon: 'alert', cost: 10, slot: 'wall', herring: true,
                d: 'A hooded hacker and a stark warning about what an open screen can cost. Hard to ignore.',
                lesson: 'Fear without an easy fix makes anxious people switch off.',
                why: 'Scare tactics work only when the fix feels easy. Without one, the most anxious people look away.' },
    fine:     { fam: 'path', name: 'Open-screen fine', icon: 'fine', cost: 12, slot: 'screen', herring: true,
                d: '£5 into the charity pot every time a screen is left open. Announced on the office screen.',
                lesson: 'A fine turns a shared norm into a price. People pay it and stop feeling bad.',
                why: 'Once there is a price, leaving a screen open feels paid for, not wrong. And nobody builds a habit while they are just avoiding a fine.' },
    shame:    { fam: 'elephant', name: 'Wall of shame', icon: 'shame', cost: 20, slot: 'social', herring: true,
                d: 'Names everyone who left a screen open this week. Nobody wants to be on it.',
                lesson: 'Shame makes people hide mistakes, not fix them.',
                why: 'Public shaming feels tough, but the people who care most about fitting in pull away, and the good will that champions and recognition run on drains.' },
    training: { fam: 'rider', name: 'Compulsory e-learning', icon: 'learn', cost: 30, slot: 'meeting', herring: true,
                d: 'Thirty minutes of security training for everyone, booked into the meeting room.',
                lesson: 'They already knew. Knowing is not doing, and it cost the most.',
                why: 'Everyone on this floor already knows to lock their screen. Training fixes a knowledge gap that was not there, and the busiest people resent the time.' },
  };

  // Effect sizes, kept here so the balance harness can see them
  OH.FX = {
    posterDesk: 0.18, posterDeskR: 2.3, posterRoute: 0.3, posterRouteR: 1.3, clutterR: 5, clutter: 0.8, screen: 0.3, note: 0.6, champion: 0.3, championR: 2.8, wallStep: 0.025, wallMax: 0.12, huddle: 0.26, huddleFade: 240, fatigue: 0.3,
    lunch: -0.12, rush: -0.12, fresh: 0.1, deadline: -0.14,
    // red herrings
    scaryRider: 0.13, scaryFear: 0.3, fineFirst: 0.12, fineAfter: -0.1, shameBase: 0.16, shameElephant: 0.2, shameDrain: 0.5, training: 0.05, trainingLoad: 0.1,
  };

  OH.STATES = ['Unaware', 'Aware', 'Understands', 'Tries', 'Habit'];

  // ---------- Maps ----------
  // # wall  g glass  . floor  D desk  s desk chair  K counter  C coffee  w water
  // T table  c chair  S sofa  B beanbag  P plant  p printer  d docking  R reception
  // M meeting table  m meeting chair  X table tennis  L lift  G gate  b barrier  E entrance
  OH.MAPS = {
    l1: {
      rows: [
        '#################',
        '#KKCKg.sss.Hg.m.#',
        '#w...g.DDD..g.Mm#',
        '#.cTc..DDD....Mm#',
        '#.cTcg.sss.Hg.m.#',
        'L..p........OO.P#',
        '#################',
      ],
      zones: [['kitchen', 1, 1, 4, 4], ['desks', 6, 1, 11, 4], ['meeting', 13, 1, 15, 4], ['hub', 0, 5, 16, 5]],
      fallbackZone: 'corridor',
    },
  };

  OH.ZONES = {
    kitchen:   { name: 'kitchen' },
    desks:     { name: 'desk area' },
    meeting:   { name: 'meeting corner' },
    hub:       { name: 'corridor' },
    corridor:  { name: 'corridor' },
  };

  // ---------- People ----------
  // p: how likely they are to lock up on their own, before anything changes
  OH.ARCH = {
    // sus: how strongly they respond to each family. lesson: what the game teaches about them.
    steady:    { label: 'Steady', fear: 0, p: 0.5, social: 0.5, coffee: 1, sus: { rider: 1.3, elephant: 0.9, path: 1.0 }, best: 'rider',
                 lesson: 'does what is asked once it is clear. Clear, timely information works.', note: 'Reliable. Once something sticks, it stays stuck.' },
    newbie:    { label: 'New starter', fear: 1, p: 0.42, social: 0.6, coffee: 1, sus: { rider: 1.0, elephant: 1.5, path: 1.0 }, best: 'elephant',
                 lesson: 'copies what everyone else does. Show that it is normal here.', note: 'Keen to fit in. Watches what everyone else does.' },
    curious:   { label: 'Curious', fear: 0, p: 0.38, social: 0.6, coffee: 2, sus: { rider: 1.4, elephant: 1.0, path: 0.8 }, best: 'rider',
                 lesson: 'reads every message. The right one at the right time lands.', note: 'Reads everything, forgets half of it by lunch.' },
    connector: { label: 'Connector', fear: 0.3, p: 0.3, social: 0.95, coffee: 2, sus: { rider: 0.6, elephant: 1.6, path: 0.9 }, best: 'elephant',
                 lesson: 'follows people, not posters. A colleague they like wins them round.', note: 'Knows everyone. Always in the kitchen.' },
    focused:   { label: 'Heads-down', fear: 0.6, p: 0.32, social: 0.3, coffee: 1, printer: true, sus: { rider: 0.6, elephant: 0.7, path: 1.6 }, best: 'path',
                 lesson: 'never looks up from work. Make the right thing easy, right where they are.', note: 'Guards their focus. Jumps up and goes.' },
    stretched: { label: 'Stretched', fear: 1, p: 0.2, social: 0.35, coffee: 1, meeting: true, sus: { rider: 0.6, elephant: 0.9, path: 1.6 }, best: 'path',
                 lesson: 'is too stretched to remember. Make it automatic or impossible to miss.', note: 'Overloaded and always late for the next thing.' },
  };

  OH.FIRST = ['Priya','Tom','Aisha','Callum','Mei','Seun','Rhys','Hannah','Kwame','Sophie','Dev','Niamh','Marcus','Zara','Ollie','Fatima','Gareth','Leah','Tariq','Eilidh','Ben','Chloe','Ravi','Grace','Jamal','Freya','Ade','Imogen','Luca','Shona','Hamza','Ellie','Femi','Rosie','Arjun','Bethan','Kai','Martha','Yusuf','Isla','Dan','Nadia','Owen','Amara','Finn','Jas'];
  OH.LOOK = {
    skin: ['#F7D7BD', '#EDBF98', '#D59A6C', '#B07548', '#8A5733', '#5E3A22'],
    hair: ['#1D1717', '#3A2416', '#6B3E1F', '#B5651D', '#E3B04B', '#E8E0D2', '#B8322B', '#6A3FBF', '#F0609E', '#1D1717', '#3A2416'],
    style: ['short', 'long', 'bun', 'curly', 'bald', 'pony', 'afro', 'bob', 'spiky', 'short', 'long'],
    top: ['#2B59FF', '#FF8A3D', '#14B8A6', '#8E5CF7', '#F2C14E', '#22305C', '#E8434F', '#33CC8C', '#FFFFFF', '#0EA5E9'],
    acc: ['none', 'none', 'none', 'glasses', 'glasses', 'headphones', 'beanie', 'lanyard'],
  };
  // Zoë: the agency's behaviour change consultant
  OH.ZOE = { name: 'Zoë', look: { skin: '#B07548', hair: '#2B1712', style: 'bun', top: '#FF2E88', acc: 'none', legs: '#1A1442', tablet: true } };
  OH.JORDAN = { name: 'Jordan', look: { skin: '#EDBF98', hair: '#B5651D', style: 'short', top: '#FF4F8B', acc: 'none', legs: '#22305C' } };

  OH.LINES = {
    locked: ['Win + L.', 'Locked.', 'Locked it.', 'Muscle memory.', 'Done.'],
    turnback: ['Oh! My screen.', 'Hang on...', 'Back in a sec.', 'Nearly forgot.'],
    nudged: ['Oops! Going back.', 'Good shout.', 'Ah, yes.', 'On it.'],
    open: ['Back in two.', "It'll be fine.", 'Quick one.', 'Coffee!'],
    champ: ['Got a sec?', 'Quick tip.', 'Win + L. Easy.', 'Seen this?'],
    // what people say when a red herring makes things worse
    harm: {
      scary: ['Too grim to think about.', 'Not my problem.', "Can't deal with that today."],
      fine: ["I'll pay the fiver.", "It's for charity anyway.", 'Worth a fiver.'],
      shame: ['Name me, then.', 'Whatever. Wall it.', 'Not playing that game.'],
      training: ['Did the module. Still forgot.', 'Knew that already.', 'Lost half an hour to that.'],
    },
  };

  // ---------- Levels ----------
  OH.LEVELS = [
    {
      id: 'l1', num: 1, floor: '4', title: 'Product and Design', problem: 'Unlocked screens',
      behaviour: 'Lock your screen when you leave your desk',
      map: 'l1', seed: 4546, staffSeed: 77, seeds: [4546, 4408, 4103, 4594, 4381, 4236],
      palette: { accent: '#FF4F8B', accent2: '#FF9A3C', rug: '#FFB4C9', carpet: '#D5DCF6' },
      budget: 60,
      dayStart: 525, dayEnd: 1020,
      depts: ['Product', 'Design'],
      people: ['steady', 'connector', 'curious', 'newbie', 'focused', 'stretched'],
      // ring order mixes the red herrings in, so position never gives them away
      interventions: ['poster', 'scary', 'fine', 'screen', 'note', 'autolock', 'shame', 'champion', 'wall', 'huddle', 'training'],
      dests: {
        kitchen: { x: 4.5, y: 3.5, label: 'Kitchen' },
        lift: { x: 0.6, y: 5.5, label: 'Lifts' },
        printer: { x: 3.5, y: 5.3, label: 'Printer' },
        meeting: { x: 12.5, y: 3.5, label: 'Meeting room' },
      },
      // h: how high the spot sits on screen, so taps land on what you see
      slots: [
        { id: 'w-door', type: 'wall', x: 6.5, y: 3.5, h: 0.6, label: 'Kitchen door' },
        { id: 'w-pod', type: 'wall', x: 10.5, y: 2.6, h: 0.6, label: 'Pod end' },
        { id: 'w-gap', type: 'wall', x: 10.6, y: 5.6, h: 0.6, label: 'Corridor' },
        { id: 'w-kitchen', type: 'wall', x: 4.5, y: 2.5, h: 0.6, label: 'Kitchen' },
        { id: 's-desk', type: 'screen', x: 6.5, y: 1.0, h: 1.15, label: 'Office screen', wall: true },
        { id: 'pod-A', type: 'pod', x: 10.5, y: 1.5, h: 0.3, pod: 'A', label: 'Window pod' },
        { id: 'pod-B', type: 'pod', x: 10.5, y: 4.4, h: 0.3, pod: 'B', label: 'Aisle pod' },
        { id: 'soc-coffee', type: 'social', x: 3.5, y: 2.4, h: 0.6, label: 'Coffee machine' },
        { id: 'soc-corr', type: 'social', x: 6.5, y: 5.5, h: 0.6, label: 'Corridor' },
        { id: 'meet', type: 'meeting', x: 13.5, y: 1.6, h: 0.6, label: 'Meeting room' },
      ],
    },
  ];

  // ---------- The tower ----------
  OH.FLOORS = [
    { id: 'f14', floor: '14', title: 'Sales and Leadership', line: 'Low trust, busy diaries and every threat at once.', soon: true },
    { id: 'f9', floor: '9', title: 'Finance and Operations', line: 'Attackers love the people who move the money.', soon: true },
    { id: 'f4', floor: '4', title: 'Product and Design', line: 'Lock your screen when you leave your desk.', soon: false, level: 'l1' },
    { id: 'g', floor: 'G', title: 'Reception', line: 'Strangers, tailgaters and visitors.', soon: true },
  ];
})();
