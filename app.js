const state = {
  roster: { pm:[], creative:[], consultant:[], specialist:[], manager:[] },
  picks: { pm:null, creative1:null, creative2:null, consultant:null, specialist:null, manager:null },
  menu: { el: null, anchor: null, role: null, slot: null },
};

async function init() {
  const res = await fetch('roster.json');
  state.roster = await res.json();

  // Wire buttons
  document.querySelectorAll('.slot').forEach(btn => {
    btn.innerHTML = '+';
    btn.addEventListener('click', (e) => openMenu(e.currentTarget));
    btn.addEventListener('keydown', (e) => { if (e.key === 'Enter') openMenu(e.currentTarget); });
  });

  document.getElementById('resetBtn').addEventListener('click', reset);
  document.getElementById('downloadBtn').addEventListener('click', downloadJSON);
  document.getElementById('submitBtn').addEventListener('click', submitTeam);

  state.menu.el = document.getElementById('menu');
  window.addEventListener('click', (e) => {
    if (!state.menu.el.contains(e.target) && !e.target.classList.contains('slot')) closeMenu();
  });
}

function openMenu(slotBtn) {
  const slot = slotBtn.dataset.slot;           // e.g. 'creative1'
  const role = slotBtn.closest('.pos').dataset.role; // e.g. 'creative'
  state.menu.slot = slot;
  state.menu.role = role;
  state.menu.anchor = slotBtn;

  // Build options, filtered by already picked
  const already = new Set(Object.values(state.picks).filter(Boolean));
  const current = state.picks[slot];
  if (current) already.delete(current); // keep current option available in its own menu
  const options = state.roster[role].filter(name => !already.has(name));

  renderMenu(options);
  positionMenu(slotBtn);
}

function renderMenu(options) {
  const m = state.menu.el;
  m.innerHTML = '';
  if (!options.length) {
    const div = document.createElement('div');
    div.className = 'empty';
    div.textContent = 'No available people';
    m.appendChild(div);
  } else {
    options.forEach(name => {
      const btn = document.createElement('button');
      btn.className = 'item';
      btn.type = 'button';
      btn.textContent = name;
      btn.addEventListener('click', () => selectPerson(name));
      m.appendChild(btn);
    });
  }
  m.classList.remove('hidden');
}

function positionMenu(anchor) {
  const rect = anchor.getBoundingClientRect();
  const m = state.menu.el;
  const top = rect.bottom + window.scrollY + 6;
  const left = rect.left + window.scrollX - 4;
  m.style.top = top + 'px';
  m.style.left = left + 'px';
}

function closeMenu() {
  state.menu.el.classList.add('hidden');
  state.menu.slot = null;
  state.menu.role = null;
  state.menu.anchor = null;
}

function selectPerson(name) {
  const { slot } = state.menu;
  state.picks[slot] = name;
  updateSlots();
  closeMenu();
}

function updateSlots() {
  const already = new Set(Object.values(state.picks).filter(Boolean));
  document.querySelectorAll('.slot').forEach(btn => {
    const slot = btn.dataset.slot;
    const val = state.picks[slot];
    if (val) {
      btn.classList.add('filled');
      btn.textContent = shortName(val);
      btn.title = val + ' (click to change)';
    } else {
      btn.classList.remove('filled');
      btn.textContent = '+';
      btn.title = 'Click to choose';
    }
  });
}

function shortName(full) {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const last = parts.pop();
  const initial = last[0].toUpperCase();
  return parts.join(' ') + ' ' + initial + '.';
}

function reset() {
  Object.keys(state.picks).forEach(k => state.picks[k] = null);
  updateSlots();
  toast('Team reset');
}

function downloadJSON() {
  const data = {
    team: {
      pm: state.picks.pm,
      creative1: state.picks.creative1,
      creative2: state.picks.creative2,
      consultant: state.picks.consultant,
      specialist: state.picks.specialist,
      manager: state.picks.manager,
    },
    timestamp: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dream-team.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function submitTeam() {
  // Basic validation: all positions filled
  const vals = Object.values(state.picks);
  if (vals.some(v => !v)) {
    toast('Please fill all positions before submitting.');
    return;
  }
  console.log('Submitted team:', state.picks);
  toast('Team submitted! (check console)');
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 1800);
}

init();