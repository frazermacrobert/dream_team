/* OFFICE HOURS: maps, people, floors and tuning values */
(function () {
  const OH = window.OH;

  // ---------- Tuning ----------
  OH.CFG = {
    SEC_PER_GMIN: 0.5,      // real seconds per game minute at 1x
    WALK: 1.05,             // tiles per game minute
    RUSH: 1.35,
    SPEEDS: [1, 2, 3],
    DMG_MOMENT: 25,         // catching someone at the moment
    DMG_PHISH: 30,          // getting a phishing email reported
    DMG_SELF: 14,           // locking up without help
    DMG_IDLE: 0,
    MISS_PEN: 12,           // resistance added back on a miss
    WINDOW: 13,             // game minutes to catch a walk-away
    PHISH_WINDOW: 16,
    GOAL: 11,               // people at Habit to win (of 16)
    THRESHOLDS: [75, 230, 430, 680, 980, 1350, 1800],
  };

  // Resistance by personality
  OH.RES = { focused: 150, connector: 110, sceptic: 200, curious: 105, stretched: 165, steady: 125, newbie: 95 };

  // Upgrade cards, in Elephant, Rider, Path families
  OH.FAMILIES = {
    rider:    { name: 'Direct the Rider',     short: 'Rider',    col: '#2F6BFF', blurb: 'Clear, timely information' },
    elephant: { name: 'Motivate the Elephant', short: 'Elephant', col: '#FF4F8B', blurb: 'Feelings and belonging' },
    path:     { name: 'Shape the Path',       short: 'Path',     col: '#FF8A1A', blurb: 'Make it easy' },
  };
  OH.CARDS = {
    warning:   { fam: 'rider', name: 'Longer warning', icon: 'clock', d: ['Moments stay catchable 60% longer.', 'Moments stay catchable twice as long.'] },
    ripple:    { fam: 'rider', name: 'Ripple nudge', icon: 'ripple', d: ['Each catch also hits everyone within 2 desks for half.', 'Ripple hits for 80% and reaches further.'] },
    briefing:  { fam: 'rider', name: 'Morning briefing', icon: 'mega', d: ['Right now: a short, useful briefing hits everyone on the floor for 15.', 'Another briefing, this time for 25.'] },
    radar:     { fam: 'rider', name: 'Phish radar', icon: 'radar', d: ['Phishing emails give you twice as long and report for 50% more.', 'People also start spotting phish on their own.'] },
    champion:  { fam: 'elephant', name: 'Cyber Champion', icon: 'star', d: ['Jordan sets up in the kitchen and talks round anyone nearby. Can challenge strangers.', 'Jordan reaches further and persuades faster.'] },
    shoutout:  { fam: 'elephant', name: 'Shout-outs', icon: 'clap', d: ['When someone reaches Habit, everyone near them takes 9.', 'Shout-outs hit for 15.'] },
    streak:    { fam: 'elephant', name: 'Hot streak', icon: 'flame', d: ['Each catch in a row adds 15% damage, up to +75%.', 'Each catch in a row adds 25%, up to +125%.'] },
    peers:     { fam: 'elephant', name: 'Good peer pressure', icon: 'people', d: ['People at Habit slowly win over their neighbours.', 'Their influence doubles.'] },
    poster:    { fam: 'path', name: 'Desk poster', icon: 'poster', d: ['A reminder by the most stubborn pod. People there often lock up on their own.', 'A second poster at the next pod.'] },
    autolock:  { fam: 'path', name: 'Auto-lock', icon: 'lock', d: ['Missed moments no longer hurt security or add resistance.', 'Missed moments now chip 5 off resistance too.'] },
    filter:    { fam: 'path', name: 'Call filter', icon: 'phone', d: ['Blocks 70% of time-wasting sales calls. Calmer people lock up on their own more.', 'Blocks every sales call.'] },
    nomeet:    { fam: 'path', name: 'Meeting-free mornings', icon: 'cal', d: ['Cancels morning meetings. Calmer people forget less and lock up on their own more.', 'Nobody rushes all day.'] },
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

  // ---------- The tower ----------
  OH.FLOORS = [
    { id: 'f14', floor: '14', title: 'Sales and Leadership', line: 'Low trust, busy diaries and every threat at once.', soon: true },
    { id: 'f9', floor: '9', title: 'Finance and Operations', line: 'Attackers love the people who move the money.', soon: true },
    { id: 'f4', floor: '4', title: 'Product and Design', line: 'Lock your screen when you leave your desk.', soon: false },
    { id: 'g', floor: 'G', title: 'Reception', line: 'Strangers, tailgaters and visitors.', soon: true },
  ];

  OH.SLICE = {
    id: 'f4', floor: '4', title: 'Product and Design', map: 'office', seed: 404, staff: 16,
    palette: { accent: '#FF4F8B', accent2: '#FF9A3C', rug: '#FFB4C9', carpet: '#D5DCF6' },
    behaviour: 'Lock your screen when you leave your desk',
    depts: ['Product', 'Design', 'Engineering', 'Research'],
    // first person and the rest of their pod, then everyone else
    podA: [{ ak: 'steady', res: 25, name: 'Sam O.' }, { ak: 'newbie', res: 40 }, { ak: 'curious', res: 45 }, { ak: 'connector', res: 55 }, { ak: 'steady', res: 60 }, { ak: 'focused', res: 65 }],
    rest: ['sceptic', 'sceptic', 'stretched', 'stretched', 'focused', 'curious', 'connector', 'steady', 'focused', 'newbie'],
    meetings: [{ at: 660, dur: 35, n: 6 }, { at: 840, dur: 45, n: 7 }, { at: 930, dur: 30, n: 6 }],
    phishWaves: [645, 855],
    strangers: [750, 960],
    boss: { at: 900, res: 260, name: 'Gavin', role: 'Sales Director' },
    callsFrom: 600,
    dayStart: 570, end: 1050,
  };
})();
