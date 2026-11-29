/* OFFICE HOURS: maps, people, floors and tuning values */
(function () {
  const OH = window.OH;

  // ---------- Tuning ----------
  OH.CFG = {
    WALK: 1.55,            // tiles per game minute
    RUSH: 1.45,            // walking multiplier when late
    RING_SPEED: 11,        // broadcast pulse, tiles per game minute
    SPEEDS: [1, 2, 4],
    BASE_DO: [0.04, 0.16, 0.36, 0.66, 0.92], // chance of doing the behaviour by state
    TOOLS: {
      broadcast:   { name: 'Broadcast', cost: 20, cd: 75,  verb: 'Tap anywhere to send it', blurb: 'A company-wide email. Huge reach, light touch.' },
      poster:      { name: 'Poster',    cost: 14, cd: 18,  verb: 'Tap a spot to put it up', blurb: 'A lasting reminder for everyone who walks past.', radius: 2.7, max: 4 },
      champion:    { name: 'Champion',  cost: 26, cd: 100, verb: 'Tap a spot to send Jordan', blurb: 'A trusted colleague who chats people round.', radius: 3.2, dur: 85 },
      nudge:       { name: 'Nudge',     cost: 4,  cd: 4,   verb: 'Tap a person to nudge them', blurb: 'A timely ping to one person.' },
      recognition: { name: 'Recognise', cost: 6,  cd: 22,  verb: 'Tap someone who just did it', blurb: 'Thank someone who got it right.' },
    },
    TOOL_ORDER: ['broadcast', 'poster', 'champion', 'nudge', 'recognition'],
  };

  OH.STATES = ['Unaware', 'Aware', 'Understands', 'Tries', 'Habit'];
  OH.STATE_COL = ['#5D5F8A', '#2F6BFF', '#8C4BFF', '#FF7A1A', '#10B27C'];

  // ---------- Maps ----------
  // # wall  g glass  . floor  D desk  s desk chair  K counter  C coffee  w water
  // T table  c chair  S sofa  B beanbag  P plant  p printer  d docking  R reception
  // M meeting table  m meeting chair  X table tennis  L lift  G gate  b barrier  E entrance
  OH.MAPS = {
    office: {
      rows: [
        '############################',
        '#KKCKKw.#.sss..sss..g......#',
        '#.......#.DDD..DDD..g.mmmm.#',
        '#.cTTc..#.DDD..DDD..g.MMMM.#',
        '#.cTTc....sss..sss..g.MMMM.#',
        '#...................g.mmmm.#',
        '#P......#.sss..sss..g......#',
        '####..###.DDD..DDD..ggg.ggg#',
        '#SS.......DDD..DDD.........#',
        '#.........sss..sss...B....B#',
        'L.....................XX...#',
        'L.....................XX...#',
        '#.RRR.....p.dd.......S.TT.S#',
        '#P.....P.....dd....P.SS..SS#',
        '############################',
      ],
      zones: [
        ['kitchen', 1, 1, 7, 6], ['desks', 9, 1, 19, 9], ['meeting', 21, 1, 26, 6],
        ['breakout', 21, 8, 26, 13], ['reception', 1, 8, 8, 13], ['hub', 9, 10, 19, 13],
      ],
      fallbackZone: 'corridor',
      windowsTop: true,
    },
    lobby: {
      rows: [
        '###########LLLLLL###########',
        '#P........................P#',
        '#..........................#',
        '#...SSS..............SSS...#',
        '#..........................#',
        '#P........................P#',
        '#bbbbbbbbbbGGGGGGbbbbbbbbbb#',
        '#..........................#',
        '#KKCKKK..............RRRR..#',
        '#..........................#',
        '#.cTc.cTc..........P..SSS..#',
        '#.cTc.cTc.............TTT..#',
        '#.....................SSS..#',
        '#P.......P........P.......P#',
        '############EEEE############',
      ],
      zones: [
        ['lifts', 1, 1, 26, 5], ['gates', 1, 6, 26, 7], ['cafe', 1, 8, 9, 13],
        ['reception', 19, 7, 26, 9], ['seating', 19, 10, 26, 13],
      ],
      fallbackZone: 'concourse',
      windowsTop: false,
    },
  };

  OH.ZONES = {
    kitchen:   { name: 'kitchen',        social: 1.6, vis: 1.2 },
    desks:     { name: 'desk area',      social: 0.7, vis: 1.0 },
    meeting:   { name: 'meeting room',   social: 0.4, vis: 0.6 },
    breakout:  { name: 'breakout area',  social: 1.4, vis: 1.0 },
    reception: { name: 'reception',      social: 1.1, vis: 1.3 },
    hub:       { name: 'printer and docking hub', social: 1.0, vis: 1.15 },
    corridor:  { name: 'corridor',       social: 1.0, vis: 1.1 },
    lifts:     { name: 'lift lobby',     social: 0.9, vis: 1.0 },
    gates:     { name: 'security gates', social: 1.0, vis: 1.3 },
    cafe:      { name: 'café',           social: 1.6, vis: 1.2 },
    seating:   { name: 'seating area',   social: 1.3, vis: 0.9 },
    concourse: { name: 'concourse',      social: 1.0, vis: 1.1 },
  };

  // ---------- People ----------
  OH.ARCH = {
    focused:   { label: 'Heads-down', attn: 0.55, trust: 0.6, busy: 0.86, habit: 1.3, infl: 0.35, social: 0.3, work: [60, 110],
                 sus: { broadcast: 0.7, poster: 0.9, champion: 0.8, nudge: 0.8, recognition: 1.0 },
                 note: 'Guards their focus. Interruptions mid-task rarely land.' },
    connector: { label: 'Connector', attn: 0.7, trust: 0.65, busy: 0.5, habit: 0.9, infl: 0.95, social: 0.95, work: [25, 50],
                 sus: { broadcast: 0.8, poster: 0.9, champion: 1.45, nudge: 1.0, recognition: 1.45 },
                 note: 'Knows everyone. What they do, others copy.' },
    sceptic:   { label: 'Sceptic', attn: 0.6, trust: 0.3, busy: 0.6, habit: 1.0, infl: 0.6, social: 0.5, work: [40, 80],
                 sus: { broadcast: 0.35, poster: 0.6, champion: 1.3, nudge: 0.7, recognition: 0.9 },
                 note: 'Tunes out corporate messages. Listens to colleagues.' },
    curious:   { label: 'Curious', attn: 0.85, trust: 0.7, busy: 0.5, habit: 0.7, infl: 0.5, social: 0.6, work: [30, 60],
                 sus: { broadcast: 1.3, poster: 1.3, champion: 1.0, nudge: 1.1, recognition: 1.0 },
                 note: 'Reads everything, forgets half of it by lunch.' },
    stretched: { label: 'Stretched', attn: 0.4, trust: 0.55, busy: 0.95, habit: 0.8, infl: 0.4, social: 0.35, work: [45, 90],
                 sus: { broadcast: 0.6, poster: 1.0, champion: 0.9, nudge: 1.2, recognition: 1.1 },
                 note: 'Overloaded and always late for the next thing.' },
    steady:    { label: 'Steady', attn: 0.65, trust: 0.6, busy: 0.6, habit: 1.1, infl: 0.5, social: 0.5, work: [45, 75],
                 sus: { broadcast: 1, poster: 1, champion: 1, nudge: 1, recognition: 1 },
                 note: 'Reliable. Once something sticks, it stays stuck.' },
    newbie:    { label: 'New starter', attn: 0.8, trust: 0.8, busy: 0.45, habit: 0.9, infl: 0.2, social: 0.6, work: [35, 60],
                 sus: { broadcast: 1.2, poster: 1.1, champion: 1.1, nudge: 1.2, recognition: 1.3 },
                 note: 'Keen to fit in. Watches what everyone else does.' },
  };

  OH.MOODS = [
    { label: 'In a great mood today', attn: 0.1, trust: 0.08, busy: 0 },
    { label: 'Running on four hours of sleep', attn: -0.15, trust: 0, busy: 0.05 },
    { label: 'Has a deadline at four', attn: -0.05, trust: 0, busy: 0.12 },
    { label: null, attn: 0, trust: 0, busy: 0 },
    { label: null, attn: 0, trust: 0, busy: 0 },
  ];

  OH.FIRST = ['Priya','Tom','Aisha','Callum','Mei','Seun','Rhys','Hannah','Kwame','Sophie','Dev','Niamh','Marcus','Zara','Ollie','Fatima','Gareth','Leah','Tariq','Eilidh','Ben','Chloe','Ravi','Grace','Jamal','Freya','Ade','Imogen','Luca','Shona','Hamza','Ellie','Femi','Rosie','Arjun','Bethan','Kai','Martha','Yusuf','Isla','Dan','Nadia','Owen','Amara','Finn','Jas','Harriet','Ibrahim','Molly','Sanjay','Erin','Tobi','Lily','Ewan','Maya','Connor','Saoirse','Anya'];
  OH.LOOK = {
    skin: ['#F7D7BD', '#EDBF98', '#D59A6C', '#B07548', '#8A5733', '#5E3A22'],
    hair: ['#1D1717', '#3A2416', '#6B3E1F', '#B5651D', '#E3B04B', '#E8E0D2', '#B8322B', '#6A3FBF', '#F0609E', '#1D1717', '#3A2416'],
    style: ['short', 'long', 'bun', 'curly', 'bald', 'pony', 'afro', 'bob', 'spiky', 'short', 'long'],
    top: ['#2B59FF', '#FF5C8A', '#FF8A3D', '#14B8A6', '#8E5CF7', '#F2C14E', '#22305C', '#E8434F', '#33CC8C', '#FFFFFF', '#0EA5E9', '#C026D3'],
    acc: ['none', 'none', 'none', 'glasses', 'glasses', 'headphones', 'beanie', 'lanyard'],
  };

  OH.LINES = {
    doYes: { leaveDesk: ['Win + L.', 'Locked.', 'Locked it.', 'Muscle memory.'], gate: ['Pass up!', 'Beep.', 'Badge on.'], phish: ['Nice try. Reported.', 'That looks phishy.', 'Reported.'] },
    doNo: { leaveDesk: ['Back in two.', "It'll be fine.", 'Quick one.'], gate: ['They know me.', 'Hands full.', 'Forgot it.'], phish: ['Free voucher?!', 'Clicked it.', 'Oops.'] },
    bcRead: ['Huh, fair point.', "Oh, that's us?", 'Noted.', 'Makes sense.'],
    bcSkim: ['Later.', 'Mark as read.', 'No time.', 'Skimmed it.'],
    bcSceptic: ['Another email.', 'Who wrote this?', 'Show me why.'],
    nudgeOk: ['Oops! Going back.', 'Good shout.', 'Ah, yes.', 'On it.'],
    nudgeNo: ['Not now!', 'Mid-flow.', 'Busy.', 'Later!'],
    nudgeNag: ['Again?', 'I heard you.', 'Alright!'],
    recog: ['Oh, thanks!', 'Me? Cheers!', 'Happy to!'],
    champ: ['Got a sec?', 'Quick tip.', 'Seen this?'],
    peer: ['How do you do that?', 'Oh, nice.', 'Good idea.'],
    poster: ['Hm, good point.', 'Fair.', 'Oh yeah.'],
  };

  // ---------- Floors ----------
  OH.LEVELS = [
    {
      id: 'lobby', ease: 1.7, floor: 'G', title: 'The Lobby', dept: 'Induction day', map: 'lobby',
      behaviour: 'Show your pass at the security gates', metric: 'showing passes', verbShort: 'show their pass',
      moments: ['gate'], start: 510, end: 645, secPerGmin: 0.62,
      staff: 8, budget: 80, trust: 70, target: 0.5,
      tools: ['broadcast', 'nudge'],
      states: [2, 4, 2, 0, 0],
      arch: ['steady', 'curious', 'connector', 'focused', 'sceptic', 'stretched', 'newbie', 'steady'],
      depts: ['Product', 'Finance', 'Sales', 'Design', 'Legal', 'People'],
      relevance: { gates: 1.5, concourse: 1.1, lifts: 1.0, cafe: 0.9, reception: 1.1, seating: 0.8 },
      tutorial: true, seed: 101,
      palette: { accent: '#FF4F8B', accent2: '#FF9A3C', rug: '#FFB4C9', carpet: '#D9DDF5' },
      intro: 'Every floor of the Meridian starts here. New hires are wandering through the gates without showing their passes. Get the habit going before the morning rush ends.',
      tip: 'Broadcasts make people aware. Nudging someone as they reach the gates is what changes what they do.',
    },
    {
      id: 'f4', ease: 1.3, floor: '4', title: 'Product and Design', dept: 'Floor 4', map: 'office',
      behaviour: 'Lock your screen when you leave your desk', metric: 'locking screens', verbShort: 'lock up',
      moments: ['leaveDesk'], start: 510, end: 1050, secPerGmin: 0.5,
      staff: 16, budget: 140, trust: 72, target: 0.7,
      tools: ['broadcast', 'poster', 'nudge', 'recognition'],
      states: [4, 6, 4, 2, 0],
      arch: ['focused', 'focused', 'focused', 'connector', 'connector', 'sceptic', 'sceptic', 'curious', 'curious', 'curious', 'stretched', 'stretched', 'steady', 'steady', 'steady', 'newbie'],
      depts: ['Product', 'Design', 'Engineering', 'Research'],
      meetings: [{ at: 600, dur: 40, n: 6 }, { at: 690, dur: 30, n: 5 }, { at: 840, dur: 55, n: 8 }, { at: 940, dur: 30, n: 5 }],
      relevance: { desks: 1.5, hub: 1.3, corridor: 0.9, kitchen: 0.85, breakout: 0.8, reception: 0.7, meeting: 0.5 },
      seed: 404,
      palette: { accent: '#FF4F8B', accent2: '#FF9A3C', rug: '#FFB4C9', carpet: '#D5DCF6' },
      intro: 'Floor 4 builds the product. Screens full of unreleased designs sit unlocked whenever people wander off. Get at least 70% locking up by 17:30.',
      tip: 'Watch for desks flashing orange. That person just walked away from an open screen.',
    },
    {
      id: 'f9', ease: 1.75, floor: '9', title: 'Finance and Operations', dept: 'Floor 9', map: 'office',
      behaviour: 'Report phishing emails instead of clicking', metric: 'reporting phish', verbShort: 'report it',
      moments: ['phish'], start: 510, end: 1050, secPerGmin: 0.5,
      staff: 18, budget: 125, trust: 62, target: 0.7,
      tools: ['broadcast', 'poster', 'champion', 'nudge', 'recognition'],
      states: [7, 7, 3, 1, 0],
      arch: ['focused', 'focused', 'connector', 'connector', 'sceptic', 'sceptic', 'sceptic', 'curious', 'curious', 'stretched', 'stretched', 'stretched', 'steady', 'steady', 'steady', 'newbie', 'newbie', 'focused'],
      depts: ['Finance', 'Payroll', 'Procurement', 'Operations'],
      meetings: [{ at: 610, dur: 45, n: 7 }, { at: 720, dur: 30, n: 5 }, { at: 870, dur: 50, n: 8 }],
      phishTrickle: 9,
      phishWaves: [{ at: 585, share: 0.7 }, { at: 675, share: 0.75 }, { at: 830, share: 0.8 }, { at: 950, share: 1 }],
      relevance: { desks: 1.45, hub: 1.1, corridor: 0.9, kitchen: 1.0, breakout: 0.9, reception: 0.7, meeting: 0.6 },
      seed: 909,
      palette: { accent: '#14B8A6', accent2: '#2F6BFF', rug: '#A7F0E4', carpet: '#D3E6F2' },
      intro: 'Floor 9 moves the money, so attackers love it. Phishing emails land in waves. Get people reporting them before anyone clicks. You now have a Cyber Champion.',
      tip: 'IT warns you before each wave. Prepare people before it lands, then nudge anyone who opens one.',
    },
    {
      id: 'f14', ease: 1.15, floor: '14', title: 'Sales and Leadership', dept: 'Floor 14', map: 'office',
      behaviour: 'Lock screens and report phishing', metric: 'acting securely', verbShort: 'act securely',
      moments: ['leaveDesk', 'phish'], start: 510, end: 1050, secPerGmin: 0.5,
      staff: 20, budget: 110, trust: 46, target: 0.7,
      tools: ['broadcast', 'poster', 'champion', 'nudge', 'recognition'],
      states: [9, 7, 3, 1, 0],
      arch: ['focused', 'focused', 'focused', 'connector', 'connector', 'sceptic', 'sceptic', 'sceptic', 'sceptic', 'sceptic', 'curious', 'curious', 'stretched', 'stretched', 'stretched', 'stretched', 'steady', 'steady', 'newbie', 'steady'],
      depts: ['Sales', 'Legal', 'Leadership', 'Partnerships'],
      meetings: [{ at: 585, dur: 40, n: 8 }, { at: 680, dur: 45, n: 6 }, { at: 820, dur: 50, n: 8 }, { at: 930, dur: 40, n: 7 }],
      phishTrickle: 16,
      phishWaves: [{ at: 620, share: 0.75 }, { at: 770, share: 0.8 }, { at: 905, share: 0.9 }, { at: 985, share: 1 }],
      relevance: { desks: 1.45, hub: 1.25, corridor: 0.9, kitchen: 1.0, breakout: 0.95, reception: 0.7, meeting: 0.6 },
      seed: 1414,
      palette: { accent: '#FF7A1A', accent2: '#8C4BFF', rug: '#FFD0A8', carpet: '#E0D9F2' },
      intro: "After last month's breach, Floor 14 is sceptical of anything from comms. Busy diaries, low trust, two behaviours at once. Everything you've learned, all in one day.",
      tip: 'Loud messages will cost you trust here. Colleagues and well-placed reminders work better than email.',
    },
  ];
})();
