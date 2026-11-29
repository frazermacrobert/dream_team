/* OFFICE HOURS: maps, people, levels, interventions and tuning */
(function () {
  const OH = window.OH;

  // ---------- Tuning ----------
  OH.CFG = {
    WALK: 0.5,            // tiles per game minute
    WARP_FAST: 16,        // game minutes per real second when nothing needs watching
    WARP_EASE: 6,         // when people are walking about
    WARP_INCIDENT: 4.5,   // day one: someone walks off with their screen open
    WARP_LIVE: 2.2,       // day two: a live nudge window is open
    LIVE_WINDOW: 6,       // game minutes to nudge someone who walks off
    WARP_SAVE: 3.5,       // an intervention is visibly working
    PLAN_SECONDS: 120,
    HABIT_LOCKS: 2,       // unprompted locks in a day that make it a habit
    HABIT_P: 0.94,
    NOVELTY: 0.7,         // information fades on repeat days
    PTS_PREVENTED: 100,
    PTS_HABIT: 150,
    STARS: [0.5, 0.68, 0.85], // share of the best possible score
    INTEREST_PER: 10, INTEREST_GIVE: 2, INTEREST_MAX: 10,
    REWARD: [0, 30, 45, 60], // by stars
    MAX_DAYS: 4,          // day one, day two and up to two adjusted days
  };

  OH.FAMILIES = {
    rider:    { name: 'Direct the Rider',      short: 'Rider',    col: '#2F6BFF', blurb: 'Clear, timely information' },
    elephant: { name: 'Motivate the Elephant', short: 'Elephant', col: '#FF4F8B', blurb: 'Feelings and belonging' },
    path:     { name: 'Shape the Path',        short: 'Path',     col: '#FF8A1A', blurb: 'Make the right thing easy' },
  };

  // Interventions. `slot` is the kind of spot it goes on.
  OH.INTERVENTIONS = {
    poster:   { fam: 'path', name: 'Poster', icon: 'poster', cost: 10, slot: 'wall',
                d: 'Reminds people who pass it. Several close together cancel each other out.' },
    screen:   { fam: 'rider', name: 'Screen message', icon: 'screen', cost: 20, slot: 'screen',
                d: 'A strong prompt for everyone, for part of the day.',
                variants: [
                  { k: 'am', name: 'Morning', from: 525, to: 690 },
                  { k: 'lunch', name: 'Before lunch', from: 690, to: 840 },
                  { k: 'pm', name: 'Afternoon', from: 840, to: 1020 },
                ] },
    note:     { fam: 'rider', name: 'Desk note', icon: 'note', cost: 15, slot: 'desk',
                d: 'A personal note for one person. Big effect on them.' },
    autolock: { fam: 'path', name: 'Auto-lock', icon: 'lock', cost: 55, slot: 'pod',
                d: 'Three desks lock themselves. No incidents there, but nobody learns the habit.' },
    champion: { fam: 'elephant', name: "Champion's spot", icon: 'champ', cost: 30, slot: 'social',
                d: 'Jordan chats to people nearby and wins them round. Gives you a Champion nudge that builds habits.' },
    wall:     { fam: 'elephant', name: 'Recognition wall', icon: 'wall', cost: 25, slot: 'social',
                d: 'Every time someone gets it right, everyone else is a little more likely to follow.' },
    huddle:   { fam: 'rider', name: 'Morning huddle', icon: 'huddle', cost: 20, slot: 'meeting',
                d: 'Five minutes at 09:00. Everyone starts sharp, and it fades by mid-afternoon.' },
    nudges:   { fam: 'rider', name: 'Nudge pack', icon: 'nudge', cost: 15, slot: null,
                d: 'Two extra live nudges for the next day.' },
  };

  // Effect sizes, kept here so the balance harness can see them
  OH.FX = {
    posterDesk: 0.18, posterDeskR: 2.3, posterRoute: 0.5, posterRouteR: 1.6, clutterR: 5, clutter: 0.8, screen: 0.12, note: 0.4, champion: 0.25, championR: 2.8, wallStep: 0.025, wallMax: 0.12, huddle: 0.14, huddleFadeTo: 870, fatigue: 0.3,
    lunch: -0.1, rush: -0.15,
  };

  OH.STATES = ['Unaware', 'Aware', 'Understands', 'Tries', 'Habit'];

  // ---------- Maps ----------
  // # wall  g glass  . floor  D desk  s desk chair  K counter  C coffee  w water
  // T table  c chair  S sofa  B beanbag  P plant  p printer  d docking  R reception
  // M meeting table  m meeting chair  X table tennis  L lift  G gate  b barrier  E entrance
  OH.MAPS = {
    l1: {
      rows: [
        '##################',
        '#KKCKKw#.........#',
        '#......g..sss..P.#',
        '#.cTTc.g..DDD....#',
        '#.cTTc....DDD....#',
        '#......g..sss....#',
        '#P.....g.........#',
        '###..####.....mm.#',
        'L...........P.MM.#',
        'L..p..........mm.#',
        '##################',
      ],
      zones: [['kitchen', 1, 1, 6, 6], ['desks', 8, 1, 16, 6], ['meeting', 13, 7, 16, 9], ['hub', 1, 7, 12, 9]],
      fallbackZone: 'corridor',
      windowsTop: true,
      labels: [['KITCHEN', 1.2, 6.6], ['MEETING', 14.0, 9.6], ['LIFTS', 0.9, 9.62]],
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
    steady:    { label: 'Steady', p: 0.5, social: 0.5, coffee: 1, note: 'Reliable. Once something sticks, it stays stuck.' },
    newbie:    { label: 'New starter', p: 0.42, social: 0.6, coffee: 1, note: 'Keen to fit in. Watches what everyone else does.' },
    curious:   { label: 'Curious', p: 0.38, social: 0.6, coffee: 2, note: 'Reads everything, forgets half of it by lunch.' },
    connector: { label: 'Connector', p: 0.3, social: 0.95, coffee: 2, note: 'Knows everyone. Always in the kitchen.' },
    focused:   { label: 'Heads-down', p: 0.32, social: 0.3, coffee: 1, printer: true, note: 'Guards their focus. Jumps up and goes.' },
    stretched: { label: 'Stretched', p: 0.2, social: 0.35, coffee: 1, meeting: true, note: 'Overloaded and always late for the next thing.' },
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
  };

  // ---------- Levels ----------
  OH.LEVELS = [
    {
      id: 'l1', num: 1, floor: '4', title: 'Product and Design', problem: 'Unlocked screens',
      behaviour: 'Lock your screen when you leave your desk',
      map: 'l1', seed: 4147, staffSeed: 77,
      palette: { accent: '#FF4F8B', accent2: '#FF9A3C', rug: '#FFB4C9', carpet: '#D5DCF6' },
      budget: 100, nudges: 2,
      dayStart: 525, dayEnd: 1020,
      depts: ['Product', 'Design'],
      people: ['steady', 'connector', 'curious', 'newbie', 'focused', 'stretched'],
      interventions: ['poster', 'screen', 'note', 'autolock', 'champion', 'wall', 'huddle', 'nudges'],
      dests: {
        kitchen: { x: 6.5, y: 4.5, label: 'Kitchen' },
        lift: { x: 1.2, y: 8.9, label: 'Lifts' },
        printer: { x: 3.5, y: 8.2, label: 'Printer' },
        meeting: { x: 14.5, y: 8.4, label: 'Meeting corner' },
      },
      slots: [
        { id: 'w-divider', type: 'wall', x: 13.5, y: 4.0, label: 'Pod end' },
        { id: 'w-door', type: 'wall', x: 8.5, y: 3.5, label: 'Kitchen door' },
        { id: 'w-gap', type: 'wall', x: 11.5, y: 7.2, label: 'Corridor' },
        { id: 'w-lift', type: 'wall', x: 2.2, y: 8.0, label: 'By the lifts' },
        { id: 'w-kitchen', type: 'wall', x: 5.5, y: 5.6, label: 'Kitchen' },
        { id: 'w-meet', type: 'wall', x: 13.4, y: 8.6, label: 'Meeting corner' },
        { id: 's-corr', type: 'screen', x: 6.5, y: 7.35, label: 'Corridor screen' },
        { id: 's-desk', type: 'screen', x: 16.6, y: 3.5, label: 'Office screen' },
        { id: 'pod-A', type: 'pod', x: 14.4, y: 2.5, pod: 'A', label: 'Window pod' },
        { id: 'pod-B', type: 'pod', x: 14.4, y: 5.5, pod: 'B', label: 'Aisle pod' },
        { id: 'soc-coffee', type: 'social', x: 3.5, y: 2.4, label: 'Coffee machine' },
        { id: 'soc-corr', type: 'social', x: 8.5, y: 8.5, label: 'Corridor' },
        { id: 'meet', type: 'meeting', x: 13.6, y: 7.6, label: 'Meeting corner' },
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
