/* ── FORGE App – Main Entry ── */

// ── State ──────────────────────────────────────────────────────
const DB_KEY = 'forge_db';

function loadDB() {
  try { return JSON.parse(localStorage.getItem(DB_KEY)) || {}; } catch { return {}; }
}
function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

let db = loadDB();
let activeUser = null;
let currentTab = 'today';

// ── Utilities ──────────────────────────────────────────────────
function $(id) { return document.getElementById(id); }
function toast(msg, ms = 2200) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), ms);
}

function fmtTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

// ── Navigation ─────────────────────────────────────────────────
function goTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.pg').forEach(p => p.classList.remove('on'));
  document.querySelectorAll('.ni').forEach(b => b.classList.remove('on'));
  const pg = $(`pg-${tab}`);
  if (pg) pg.classList.add('on');
  const btn = document.querySelector(`.ni[data-tab="${tab}"]`);
  if (btn) btn.classList.add('on');

  switch (tab) {
    case 'today':   initToday(); break;
    case 'train':   renderTrain(); break;
    case 'track':   renderTracker(); break;
    case 'coach':   initCoach(); break;
    case 'settings': renderSettings(); break;
  }
}
window._goTab = goTab;

// Wire up nav buttons with data-tab attributes
document.querySelectorAll('.ni').forEach((btn, i) => {
  const tabs = ['today','train','track','coach','settings'];
  btn.dataset.tab = tabs[i] || '';
});

// ── User Select Screen ─────────────────────────────────────────
function showUserScreen() {
  const pg = $('pg-users');
  pg.classList.remove('hidden');
  renderUserList();
}

function hideUserScreen() {
  $('pg-users').classList.add('hidden');
}

function renderUserList() {
  const users = db.users || [];
  const list = $('users-list');

  if (users.length === 0) {
    list.innerHTML = '<p style="color:var(--t3);font-size:14px;text-align:center;padding:20px 0">No profiles yet</p>';
    return;
  }

  list.innerHTML = users.map((u, i) => `
    <button class="user-item" onclick="window._selectUser(${i})">
      <div class="user-avatar">${u.name.slice(0,1).toUpperCase()}</div>
      <div>
        <div class="user-name">${u.name}</div>
        <div class="user-meta">${u.goal || 'No goal set'}</div>
      </div>
    </button>
  `).join('');
}

window._selectUser = function(idx) {
  activeUser = idx;
  hideUserScreen();
  goTab('today');
};

window._startNewUser = function() {
  // Simple onboarding: just prompt for name
  const name = prompt('Enter your name:');
  if (!name || !name.trim()) return;
  if (!db.users) db.users = [];
  db.users.push({ name: name.trim(), goal: '', createdAt: today() });
  saveDB(db);
  activeUser = db.users.length - 1;
  hideUserScreen();
  goTab('today');
};

// ── Today Page ─────────────────────────────────────────────────
function initToday() {
  const user = db.users?.[activeUser];
  const name = user?.name || 'Athlete';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const dateStr = new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' });

  $('pg-today').querySelector('.pg-inner').innerHTML = `
    <div class="today-hd">
      <div>
        <div class="today-greeting">${greeting}, ${name}</div>
        <div class="today-date">${dateStr}</div>
      </div>
    </div>

    <div class="sec-hd"><div class="sec-title">Today's Workout</div></div>
    ${renderTodayWorkout()}

    <div class="sec-hd" style="margin-top:20px">
      <div class="sec-title">Quick Stats</div>
    </div>
    <div class="stat-row">
      <div class="stat-chip">
        <div class="stat-val">${getWeekWorkouts()}</div>
        <div class="stat-lbl">This week</div>
      </div>
      <div class="stat-chip">
        <div class="stat-val">${getStreak()}</div>
        <div class="stat-lbl">Day streak</div>
      </div>
      <div class="stat-chip">
        <div class="stat-val">${getTotalWorkouts()}</div>
        <div class="stat-lbl">Total</div>
      </div>
    </div>

    <div class="sec-hd" style="margin-top:20px">
      <div class="sec-title">Log Today</div>
    </div>
    <div style="display:flex;gap:10px">
      <button class="btn btn-s" style="flex:1" onclick="window._openSheet('sh-wt')">⚖ Weight</button>
      <button class="btn btn-s" style="flex:1" onclick="window._openSheet('sh-body')">📏 Measurements</button>
    </div>
  `;
}

function renderTodayWorkout() {
  const workouts = db.workouts || [];
  if (workouts.length === 0) {
    return `<div class="card" style="text-align:center;color:var(--t3);font-size:14px;padding:28px 16px">
      No workouts yet. Head to <strong style="color:var(--t2)">Train</strong> to add one.
    </div>`;
  }
  const w = workouts[0];
  return `
    <div class="workout-card" onclick="window._startWorkout(0)">
      <div class="wc-tag">${w.category || 'Workout'}</div>
      <div class="wc-name">${w.name}</div>
      <div class="wc-meta">${(w.exercises || []).length} exercises</div>
      <div class="wc-footer">
        <span style="font-size:13px;color:var(--t3)">${w.exercises?.[0]?.name || ''}</span>
        <button class="btn btn-p btn-sm">Start</button>
      </div>
    </div>
  `;
}

function getWeekWorkouts() {
  const logs = db.logs || [];
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  return logs.filter(l => new Date(l.date) >= weekAgo).length;
}

function getStreak() {
  const logs = db.logs || [];
  if (!logs.length) return 0;
  const dates = [...new Set(logs.map(l => l.date))].sort().reverse();
  let streak = 0;
  let check = today();
  for (const d of dates) {
    if (d === check) { streak++; const dt = new Date(check); dt.setDate(dt.getDate()-1); check = dt.toISOString().slice(0,10); }
    else break;
  }
  return streak;
}

function getTotalWorkouts() {
  return (db.logs || []).length;
}

// ── Train Page ─────────────────────────────────────────────────
function renderTrain() {
  const workouts = db.workouts || [];
  const inner = $('pg-train').querySelector('.pg-inner');

  inner.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px">
      <div style="font-size:20px;font-weight:500;color:var(--t1)">Workouts</div>
      <button class="btn btn-p btn-sm" onclick="window._openSheet('sh-cw')">+ New</button>
    </div>
    ${workouts.length === 0
      ? `<div class="card" style="text-align:center;color:var(--t3);padding:40px 16px;font-size:14px">
           No workouts yet. Tap <strong style="color:var(--t2)">+ New</strong> to create one.
         </div>`
      : workouts.map((w, i) => `
          <div class="workout-card">
            <div class="wc-tag">${w.category || 'Custom'}</div>
            <div class="wc-name">${w.name}</div>
            <div class="wc-meta">${(w.exercises||[]).length} exercises · ${w.exercises?.reduce((a,e)=>a+(e.sets||0),0)||0} sets</div>
            <div class="wc-footer">
              <button class="btn btn-g btn-sm" onclick="window._editWorkout(${i})">Edit</button>
              <button class="btn btn-p btn-sm" onclick="window._startWorkout(${i})">Start</button>
            </div>
          </div>
        `).join('')
    }
  `;
}

window._editWorkout = function(idx) {
  toast('Edit not yet implemented');
};

// ── Track Page ─────────────────────────────────────────────────
function renderTracker() {
  $('pg-track').querySelector('.pg-inner').innerHTML = `
    <div style="font-size:20px;font-weight:500;color:var(--t1);margin-bottom:20px">Progress</div>

    <div class="track-tabs">
      <button class="track-tab on" onclick="switchTrackTab(this,'weight')">Weight</button>
      <button class="track-tab" onclick="switchTrackTab(this,'body')">Body</button>
      <button class="track-tab" onclick="switchTrackTab(this,'skills')">Skills</button>
    </div>

    <div id="track-content"></div>
  `;
  renderTrackWeight();
}

function switchTrackTab(btn, tab) {
  document.querySelectorAll('.track-tab').forEach(t => t.classList.remove('on'));
  btn.classList.add('on');
  const fns = { weight: renderTrackWeight, body: renderTrackBody, skills: renderTrackSkills };
  fns[tab]?.();
}
window.switchTrackTab = switchTrackTab;

function renderTrackWeight() {
  const logs = (db.weightLogs || []).slice().reverse().slice(0, 10);
  $('track-content').innerHTML = `
    <div class="sec-hd">
      <div class="sec-title">Weight Log</div>
      <button class="btn btn-s btn-sm" onclick="window._openSheet('sh-wt')">+ Log</button>
    </div>
    ${logs.length === 0
      ? `<div class="card" style="text-align:center;color:var(--t3);padding:32px;font-size:14px">No weight entries yet</div>`
      : logs.map(l => `
          <div class="card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <div>
              <div style="font-family:var(--m);font-size:20px;font-weight:500">${l.val} <span style="font-size:12px;color:var(--t3)">kg</span></div>
              ${l.note ? `<div style="font-size:12px;color:var(--t3);margin-top:2px">${l.note}</div>` : ''}
            </div>
            <div style="font-size:12px;color:var(--t3);font-family:var(--m)">${l.date}</div>
          </div>`).join('')
    }
  `;
}

function renderTrackBody() {
  const logs = (db.bodyLogs || []).slice(-1)[0];
  $('track-content').innerHTML = `
    <div class="sec-hd">
      <div class="sec-title">Measurements</div>
      <button class="btn btn-s btn-sm" onclick="window._openSheet('sh-body')">+ Log</button>
    </div>
    ${!logs
      ? `<div class="card" style="text-align:center;color:var(--t3);padding:32px;font-size:14px">No measurements yet</div>`
      : `<div class="card">
          <div style="font-size:11px;color:var(--t3);margin-bottom:14px;font-family:var(--m)">${logs.date}</div>
          ${Object.entries(logs.data||{}).filter(([,v])=>v).map(([k,v])=>`
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
              <span style="color:var(--t2);font-size:14px;text-transform:capitalize">${k}</span>
              <span style="font-family:var(--m);font-size:14px">${v} cm</span>
            </div>`).join('')}
        </div>`
    }
  `;
}

function renderTrackSkills() {
  const skills = db.skills || [];
  $('track-content').innerHTML = `
    <div class="sec-hd">
      <div class="sec-title">Skill Tracks</div>
      <button class="btn btn-s btn-sm" onclick="window._openSheet('sh-new-skill-track')">+ New</button>
    </div>
    ${skills.length === 0
      ? `<div class="card" style="text-align:center;color:var(--t3);padding:32px;font-size:14px">No skill tracks yet</div>`
      : skills.map((s, i) => `
          <div class="card" style="margin-bottom:10px">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <div>
                <div style="font-size:15px;font-weight:500;color:var(--t1)">${s.name}</div>
                <div style="font-size:12px;color:var(--t3);margin-top:2px">${s.unit} · ${s.direction === 'lower' ? 'Lower is better' : 'Higher is better'}</div>
              </div>
              <button class="btn btn-s btn-sm" onclick="window._openSkillLog(${i})">Log</button>
            </div>
            ${s.logs?.length ? `<div style="font-family:var(--m);font-size:24px;font-weight:500;color:var(--p);margin-top:12px">${s.logs.at(-1).val} <span style="font-size:12px;color:var(--t3)">${s.unit}</span></div>` : ''}
          </div>`).join('')
    }
  `;
}

window._openSkillLog = function(idx) {
  const s = (db.skills||[])[idx];
  if (!s) return;
  $('sh-skill-title').textContent = `Log ${s.name}`;
  $('sk-log-unit').textContent = s.unit;
  $('sk-log-val').value = '';
  $('sk-log-note').value = '';
  window.__skillIdx = idx;
  openSheet('sh-skill');
};

// ── Coach Page ─────────────────────────────────────────────────
const CHIPS = ['What should I train today?','How do I improve form?','Create a weekly plan','Recovery tips'];

function initCoach() {
  if (window.__coachInit) return;
  window.__coachInit = true;
  renderChips();
  appendMsg('ai', "Hi! I'm your FORGE Coach. How can I help you today?");
}

function renderChips() {
  const wrap = document.querySelector('.chat-chips-wrap');
  wrap.innerHTML = CHIPS.map(c => `<button class="chip" onclick="window._chipSend(this,'${c}')">${c}</button>`).join('');
}

window._chipSend = function(el, text) {
  el.style.opacity = '0.5';
  el.style.pointerEvents = 'none';
  sendMessage(text);
};

function appendMsg(role, text) {
  const inner = document.querySelector('.chat-msgs-inner');
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.textContent = text;
  inner.appendChild(div);
  inner.parentElement.scrollTop = 999999;
}

async function sendMessage(text) {
  if (!text.trim()) return;
  appendMsg('user', text);
  $('chat-in').value = '';
  $('chat-in').style.height = '44px';

  // Stub response – replace with real API call
  const response = await fakeCoachReply(text);
  appendMsg('ai', response);
}

async function fakeCoachReply(msg) {
  await new Promise(r => setTimeout(r, 600));
  const replies = [
    "Great question! Consistency is key to progress. Make sure you're tracking your workouts and getting enough recovery time.",
    "Focus on progressive overload — gradually increase the weight or reps over time to keep making gains.",
    "Listen to your body. Rest days are just as important as training days for muscle growth and recovery.",
    "Nutrition plays a huge role. Aim for adequate protein (about 1.6–2.2g per kg of bodyweight) and stay hydrated.",
    "Set specific, measurable goals and track them in the Track tab. Small wins compound into big results!",
  ];
  return replies[Math.floor(Math.random() * replies.length)];
}

window._sendMsg = function() {
  const val = $('chat-in').value.trim();
  if (val) sendMessage(val);
};

window._clearChat = function() {
  document.querySelector('.chat-msgs-inner').innerHTML = '';
  window.__coachInit = false;
  renderChips();
  initCoach();
};

// Auto-resize textarea
$('chat-in').addEventListener('input', function() {
  this.style.height = '44px';
  this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});
$('chat-in').addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); window._sendMsg(); }
});

// ── Settings Page ──────────────────────────────────────────────
function renderSettings() {
  const user = db.users?.[activeUser];
  $('pg-settings').querySelector('.pg-inner').innerHTML = `
    <div style="font-size:20px;font-weight:500;color:var(--t1);margin-bottom:24px">Settings</div>

    <div class="settings-section">
      <div class="sec-title" style="margin-bottom:8px">Profile</div>
      <div class="settings-group">
        <div class="settings-row">
          <span class="settings-row-label">Name</span>
          <span class="settings-row-val">${user?.name || '—'}</span>
        </div>
        <div class="settings-row">
          <span class="settings-row-label">Goal</span>
          <span class="settings-row-val">${user?.goal || 'Not set'}</span>
        </div>
      </div>
    </div>

    <div class="settings-section">
      <div class="sec-title" style="margin-bottom:8px">Custom Tracking</div>
      <div class="settings-group">
        <div class="settings-row" onclick="window._openSheet('sh-cm')">
          <span class="settings-row-label">Add Custom Metric</span>
          <svg class="settings-row-arrow" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
        <div class="settings-row" onclick="window._openSheet('sh-new-skill-track')">
          <span class="settings-row-label">Add Skill Track</span>
          <svg class="settings-row-arrow" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>
    </div>

    <div class="settings-section">
      <div class="sec-title" style="margin-bottom:8px">Data</div>
      <div class="settings-group">
        <div class="settings-row" onclick="window._switchUser()">
          <span class="settings-row-label">Switch Profile</span>
          <svg class="settings-row-arrow" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
        <div class="settings-row" onclick="window._exportData()">
          <span class="settings-row-label">Export Data</span>
          <svg class="settings-row-arrow" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </div>
    </div>

    <div style="text-align:center;margin-top:32px">
      <div style="font-family:var(--m);font-size:11px;letter-spacing:0.1em;color:var(--t4)">FORGE v1.0</div>
    </div>
  `;
}

window._switchUser = function() {
  showUserScreen();
};

window._exportData = function() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'forge-data.json'; a.click();
  URL.revokeObjectURL(url);
  toast('Data exported');
};

// ── Sheets ─────────────────────────────────────────────────────
function openSheet(id) {
  const el = $(id);
  if (el) el.classList.add('on');
}
function closeSheet(id) {
  const el = $(id);
  if (el) el.classList.remove('on');
}
window._openSheet = openSheet;

// Close sheet on backdrop click
document.querySelectorAll('.bk').forEach(bk => {
  bk.addEventListener('click', e => { if (e.target === bk) bk.classList.remove('on'); });
});

// Weight log
window._logWeight = function() {
  const val = parseFloat($('wt-val').value);
  const date = $('wt-date').value || today();
  const note = $('wt-note').value.trim();
  if (isNaN(val) || val <= 0) { toast('Enter a valid weight'); return; }
  if (!db.weightLogs) db.weightLogs = [];
  db.weightLogs.push({ val, date, note });
  saveDB(db);
  $('wt-val').value = ''; $('wt-note').value = '';
  closeSheet('sh-wt');
  toast('Weight logged');
};

// Body measurements
window._logBody = function() {
  const fields = ['chest','waist','hips','arms','thighs','shoulders','neck','bodyfat'];
  const data = {};
  fields.forEach(f => { const v = $(`body-${f}`).value; if (v) data[f] = parseFloat(v); });
  if (!Object.keys(data).length) { toast('Enter at least one measurement'); return; }
  if (!db.bodyLogs) db.bodyLogs = [];
  db.bodyLogs.push({ date: today(), data });
  saveDB(db);
  fields.forEach(f => { $(`body-${f}`).value = ''; });
  closeSheet('sh-body');
  toast('Measurements saved');
};

// Skill log
window._logSkill = function() {
  const val = parseFloat($('sk-log-val').value);
  const note = $('sk-log-note').value.trim();
  const idx = window.__skillIdx;
  if (isNaN(val)) { toast('Enter a valid value'); return; }
  if (!db.skills[idx].logs) db.skills[idx].logs = [];
  db.skills[idx].logs.push({ val, note, date: today() });
  saveDB(db);
  closeSheet('sh-skill');
  toast('Logged');
};

// Add skill track
window._addSkillTrack = function() {
  const name = $('sk-name').value.trim();
  const unit = $('sk-unit').value.trim();
  const goal = parseFloat($('sk-goal').value) || null;
  const dir  = $('sk-direction').value;
  if (!name || !unit) { toast('Name and unit required'); return; }
  if (!db.skills) db.skills = [];
  db.skills.push({ name, unit, goal, direction: dir, logs: [] });
  saveDB(db);
  $('sk-name').value = ''; $('sk-unit').value = ''; $('sk-goal').value = '';
  closeSheet('sh-new-skill-track');
  toast('Skill track created');
};

// Custom metric
window._addCMetric = function() {
  const name = $('cm-name').value.trim();
  const unit = $('cm-unit').value.trim();
  const icon = $('cm-icon').value.trim();
  if (!name || !unit) { toast('Name and unit required'); return; }
  if (!db.customMetrics) db.customMetrics = [];
  db.customMetrics.push({ name, unit, icon, logs: [] });
  saveDB(db);
  $('cm-name').value = ''; $('cm-unit').value = ''; $('cm-icon').value = '';
  closeSheet('sh-cm');
  toast('Metric created');
};

// Log custom metric
window._logCMetric = function() {
  const val = parseFloat($('cl-val').value);
  const note = $('cl-note').value.trim();
  const idx = window.__cMetricIdx;
  if (isNaN(val)) { toast('Enter a valid value'); return; }
  db.customMetrics[idx].logs.push({ val, note, date: today() });
  saveDB(db);
  closeSheet('sh-cl');
  toast('Logged');
};

// Custom workout
let cwExercises = [];

window._addCWEx = function() {
  const name = $('cw-ex-name').value.trim();
  const sets = parseInt($('cw-ex-sets').value) || 3;
  const reps = $('cw-ex-reps').value.trim() || '10';
  const rest = parseInt($('cw-ex-rest').value) || 60;
  const note = $('cw-ex-note').value.trim();
  if (!name) { toast('Exercise name required'); return; }
  cwExercises.push({ name, sets, reps, rest, note });
  $('cw-ex-name').value = ''; $('cw-ex-reps').value = '';
  renderCWExList();
};

function renderCWExList() {
  $('cw-ex-list').innerHTML = cwExercises.map((e, i) => `
    <div class="ex-row">
      <div class="ex-info">
        <div class="ex-name">${e.name}</div>
        <div class="ex-meta">${e.sets} sets × ${e.reps} reps · ${e.rest}s rest</div>
      </div>
      <button class="btn btn-d btn-sm" onclick="window._removeCWEx(${i})">✕</button>
    </div>
  `).join('');
}

window._removeCWEx = function(i) {
  cwExercises.splice(i, 1);
  renderCWExList();
};

window._saveCW = function() {
  const name = $('cw-name').value.trim();
  const category = $('cw-category').value;
  if (!name) { toast('Workout name required'); return; }
  if (!db.workouts) db.workouts = [];
  db.workouts.push({ name, category, exercises: [...cwExercises] });
  saveDB(db);
  $('cw-name').value = '';
  cwExercises = [];
  renderCWExList();
  closeSheet('sh-cw');
  toast('Workout saved');
};

// ── Workout Modal ──────────────────────────────────────────────
let wmState = null;
let wmTimer = null;

window._startWorkout = function(idx) {
  const w = (db.workouts || [])[idx];
  if (!w) return;
  wmState = {
    workoutIdx: idx,
    name: w.name,
    startTime: Date.now(),
    elapsed: 0,
    sets: w.exercises.map(e => Array(e.sets).fill(null).map(() => ({ reps:'', weight:'', done: false }))),
    exercises: w.exercises,
  };
  $('wm-title').textContent = w.name;
  updateWMCounter();
  renderWMExList();
  $('wm').classList.add('on');
  startWMTimer();
};

function updateWMCounter() {
  if (!wmState) return;
  const total = wmState.sets.reduce((a,s)=>a+s.length,0);
  const done  = wmState.sets.reduce((a,s)=>a+s.filter(r=>r.done).length,0);
  $('wm-counter').textContent = `${done} / ${total} sets`;
  $('wm-progress-fill').style.width = total ? `${(done/total)*100}%` : '0%';
}

function renderWMExList() {
  $('wm-ex-list').innerHTML = wmState.exercises.map((ex, ei) => `
    <div class="wm-ex-card">
      <div class="wm-ex-header">
        <div>
          <div class="wm-ex-name">${ex.name}</div>
          <div class="wm-ex-sub">${ex.sets} sets · ${ex.reps} reps${ex.note ? ' · ' + ex.note : ''}</div>
        </div>
      </div>
      <div class="wm-col-labels">
        <div class="wm-col-lbl">Set</div>
        <div class="wm-col-lbl">Weight (kg)</div>
        <div class="wm-col-lbl">Reps</div>
        <div class="wm-col-lbl"></div>
      </div>
      <div class="wm-sets">
        ${wmState.sets[ei].map((s, si) => `
          <div class="wm-set-row${s.done ? ' done' : ''}" id="set-${ei}-${si}">
            <div class="set-num">${si+1}</div>
            <input class="set-inp${s.done?' done-inp':''}" type="text" inputmode="decimal" placeholder="0"
              value="${s.weight}" onchange="window._setWeight(${ei},${si},this.value)" />
            <input class="set-inp${s.done?' done-inp':''}" type="text" inputmode="numeric" placeholder="${ex.reps}"
              value="${s.reps}" onchange="window._setReps(${ei},${si},this.value)" />
            <button class="set-check${s.done?' done':''}" onclick="window._toggleSet(${ei},${si})">
              <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

window._setWeight = function(ei, si, v) { if (wmState) wmState.sets[ei][si].weight = v; };
window._setReps   = function(ei, si, v) { if (wmState) wmState.sets[ei][si].reps   = v; };

window._toggleSet = function(ei, si) {
  if (!wmState) return;
  wmState.sets[ei][si].done = !wmState.sets[ei][si].done;
  renderWMExList();
  updateWMCounter();
  // Start rest timer
  if (wmState.sets[ei][si].done) {
    const rest = wmState.exercises[ei].rest || 60;
    const nextName = getNextExName(ei, si);
    startRest(rest, nextName);
  }
};

function getNextExName(ei, si) {
  const sets = wmState.sets[ei];
  if (si < sets.length - 1) return wmState.exercises[ei].name;
  if (ei < wmState.exercises.length - 1) return wmState.exercises[ei+1].name;
  return 'Done!';
}

function startWMTimer() {
  clearInterval(wmTimer);
  wmTimer = setInterval(() => {
    if (!wmState) return;
    wmState.elapsed = Math.floor((Date.now() - wmState.startTime) / 1000);
    $('wm-timer').textContent = fmtTime(wmState.elapsed);
  }, 1000);
}

window._savePartial = function() {
  finalizeWorkout(false);
};

window._closeWorkout = function() {
  $('wm').classList.remove('on');
  $('wdone').classList.remove('on');
  $('rest').classList.remove('on');
  clearInterval(wmTimer);
  clearInterval(restTimer);
  wmState = null;
};

window._saveWk = function() {
  if (!wmState) return;
  finalizeWorkout(true);
};

function finalizeWorkout(show) {
  if (!wmState) return;
  const duration = wmState.elapsed;
  const donesets = wmState.sets.flat().filter(s=>s.done).length;
  const exCount  = wmState.exercises.length;

  if (!db.logs) db.logs = [];
  db.logs.push({
    date: today(),
    workoutName: wmState.name,
    duration,
    sets: donesets,
    exercises: exCount,
  });
  saveDB(db);

  $('wm').classList.remove('on');
  clearInterval(wmTimer);
  $('rest').classList.remove('on');
  clearInterval(restTimer);

  if (show) {
    $('wdone-name').textContent = wmState.name;
    $('wdone-dur').textContent  = fmtTime(duration);
    $('wdone-sets').textContent = donesets;
    $('wdone-exs').textContent  = exCount;
    $('wdone-pbs').innerHTML = '';
    $('wdone').classList.add('on');
  } else {
    toast('Workout saved');
    wmState = null;
  }
};

// ── Rest Timer ─────────────────────────────────────────────────
let restTimer = null;
let restSecs  = 0;

function startRest(secs, nextName) {
  restSecs = secs;
  $('rest-countdown').textContent = restSecs;
  $('rest-next').textContent = nextName ? `Next: ${nextName}` : '';
  $('rest').classList.add('on');
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    restSecs--;
    $('rest-countdown').textContent = restSecs;
    if (restSecs <= 0) {
      clearInterval(restTimer);
      $('rest').classList.remove('on');
    }
  }, 1000);
}

window._addRestTime = function() {
  restSecs += 15;
  $('rest-countdown').textContent = restSecs;
};

window._skipRest = function() {
  clearInterval(restTimer);
  $('rest').classList.remove('on');
};

// ── Photo Viewer ───────────────────────────────────────────────
window._sharePhoto = function() { toast('Sharing not available'); };
window._deletePhoto = function() {
  document.getElementById('photo-viewer').classList.remove('on');
  toast('Photo deleted');
};

// ── Init ───────────────────────────────────────────────────────
function init() {
  // Set today's date default on weight sheet
  $('wt-date').value = today();

  // Show user select or go straight to app
  if (!db.users?.length) {
    showUserScreen();
  } else if (activeUser === null) {
    showUserScreen();
  } else {
    goTab('today');
  }
}

init();
