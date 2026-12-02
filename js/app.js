// ממשק המשתמש: מסכים, ניווט, ושמירה.
import * as E from './engine.js';
import { ex, GOALS, LEVELS, WRIST_MODES, EFFORT, CHAINS } from './engine.js';
import { load, save, emptyState, validateBackup, requestPersist, shareOrDownload } from './storage.js';
import { buildIcs } from './ics.js';
import { today, addDays, weekStartOf, fmtDate, esc, DAY_NAMES, DAY_SHORT, uid, dow, round1 } from './util.js';

let state = load();
const app = document.getElementById('app');
const nav = document.getElementById('nav');
let flash = [];          // הודעות קצרות להצגה בראש המסך
let onboard = null;      // מצב השאלון
let restTimer = null;    // טיימר מנוחה
let holdTimer = null;    // טיימר החזקה (לתרגילי זמן)

const persist = () => save(state);

// ---------- ניווט אחורה ----------
// באפליקציה שמותקנת במסך הבית אין כפתור "אחורה" של הדפדפן, אז לכל מסך משני יש כפתור חזרה.
// שומרים רשימה של המסכים שביקרנו בהם, כדי ש"חזרה" לא תוציא מהאפליקציה.
const navStack = [location.hash || '#home'];
function trackNav() {
  const h = location.hash || '#home';
  if (navStack.length > 1 && navStack[navStack.length - 2] === h) navStack.pop();
  else if (navStack[navStack.length - 1] !== h) navStack.push(h);
}
const PARENT = { ex: '#home', w: '#week', climb: '#home', finish: '#active', active: '#home' };
function goBack() {
  if (navStack.length > 1) { history.back(); return; }
  const route = (location.hash.slice(1) || 'home').split('/')[0];
  const parent = PARENT[route] || '#home';
  navStack.splice(0, navStack.length, parent);
  location.replace(parent);
}
const backBtn = (label = 'חזרה', act = 'back') => `<button class="back" data-act="${act}"><span class="arr">→</span> ${label}</button>`;
const go = hash => { location.hash = hash; };

// ---------- קול ורטט בסוף טיימר ----------
let audio = null;
function unlockAudio() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { /* */ }
}
function beep(times = 2) {
  try {
    if (!audio) return;
    for (let i = 0; i < times; i++) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      const t0 = audio.currentTime + i * 0.3;
      g.gain.setValueAtTime(0.25, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
      o.start(t0); o.stop(t0 + 0.26);
    }
  } catch (e) { /* */ }
  navigator.vibrate?.([200, 100, 200]);
}

// ---------- עזרי תצוגה ----------
const locIcon = l => l === 'gym' ? '🏋️' : l === 'climb' ? '🧗' : '🏠';
const locName = l => l === 'gym' ? 'חדר כושר' : l === 'climb' ? 'טיפוס' : 'בית';
const statusBadge = s => ({ planned: '<span class="badge">מתוכנן</span>', done: '<span class="badge ok">בוצע ✓</span>', skipped: '<span class="badge muted">דולג</span>', active: '<span class="badge warn">בתהליך</span>' }[s] || '');
const wristBadge = e => e.wrist === 'high' ? '<span class="badge bad">שורש: גבוה</span>' : e.wrist === 'med' ? '<span class="badge warn">שורש: בינוני</span>' : '';

function fmtTarget(id, t) {
  const e = ex(id);
  const parts = [];
  if (e.measure === 'distance') parts.push(t.sets > 1 ? `${t.sets} × ${t.km * 1000} מ׳` : `${t.km} ק״מ`);
  else if (e.measure === 'time') parts.push(`${t.sets} × ${t.sec} שנ׳`);
  else parts.push(`${t.sets} × ${t.reps}`);
  if (e.measure === 'reps_weight') parts.push(t.weight != null ? `${t.weight} ק״ג` : 'משקל לבחירתך');
  return parts.join(' · ');
}
function fmtActual(id, a) {
  const e = ex(id);
  if (e.measure === 'distance') return `${a.km} ק״מ${a.min ? ` ב-${a.min} דק׳` : ''}`;
  if (e.measure === 'time') return `${a.sec} שנ׳`;
  return `${a.reps}${e.measure === 'reps_weight' && a.weight != null && a.weight !== '' ? ` × ${a.weight} ק״ג` : ''}`;
}
function itemRow(w, it, i) {
  const e = ex(it.exId);
  const t = w.targets?.[it.exId] || E.prescribe(state, it.exId, it.slot, w.id);
  const chain = it.chain ? `<span class="badge accent">${CHAINS[it.chain].name} · שלב ${e.chainStep}</span>` : '';
  return `<a class="row" href="#ex/${e.id}">
    <span class="num">${i + 1}</span>
    <span class="grow"><b>${esc(e.he)}</b>${it.surprise ? ' <span class="badge gift">🎁 הפתעה</span>' : ''} ${chain}<br><small>${fmtTarget(it.exId, t)}</small></span>
    <span class="chev">‹</span></a>`;
}

function weekCounter() {
  const ws = weekStartOf(today());
  const done = E.doneThisWeek(state, ws);
  const streak = E.weekStreak(state);
  const dots = [0, 1, 2].map(i => `<span class="dot ${i < done ? 'on' : ''}"></span>`).join('');
  return `<div class="card counter">
    <div><div class="big">${done}/3</div><small>אימונים השבוע</small></div>
    <div class="dots">${dots}</div>
    <div><div class="big">${streak ? '🔥 ' + streak : '–'}</div><small>שבועות ברצף</small></div>
  </div>`;
}

function flashHtml() {
  const h = flash.map(f => `<div class="flash">${esc(f)}</div>`).join('');
  flash = [];
  return h;
}

// ---------- מסך הבית ----------
function viewHome() {
  const d = today();
  const active = state.active && state.workouts.find(w => w.id === state.active.wid);
  const todays = state.workouts.filter(w => w.date === d && w.location !== 'climb');
  const planned = todays.find(w => w.status === 'planned');
  const done = todays.find(w => w.status === 'done');
  const next = state.workouts.filter(w => w.status === 'planned' && w.date > d).sort((a, b) => a.date.localeCompare(b.date))[0];
  const hello = state.profile.name ? `היי ${esc(state.profile.name)} 👋` : 'היי 👋';
  let main = '';
  if (active) {
    main = `<div class="card hero"><h2>אימון בתהליך</h2><p>${esc(active.title)}</p>
      <a class="btn primary big" href="#active">▶ המשך אימון</a>
      <button class="btn ghost" data-act="cancelw">✕ בטל את האימון וחזור לתוכנית</button></div>`;
  } else if (planned) {
    E.refreshWorkout(state, planned); persist();
    const mins = E.estimateMinutes(state, planned);
    main = `<div class="card hero">
      <div class="kicker">${locIcon(planned.location)} האימון של היום · ${locName(planned.location)} · כ-${mins} דק׳</div>
      <h2>${esc(planned.title)}</h2>
      ${planned.rescheduledFrom ? `<p class="note">הועבר מיום ${DAY_NAMES[dow(planned.rescheduledFrom)]}</p>` : ''}
      <div class="list">${planned.items.map((it, i) => itemRow(planned, it, i)).join('')}</div>
      <button class="btn primary big" data-act="start" data-id="${planned.id}">▶ התחל אימון</button>
      ${planned.surpriseUsed ? '' : `<button class="btn gift" data-act="surprise" data-id="${planned.id}">🎁 הפתיעו אותי</button>`}
      <button class="btn ghost" data-act="skipw" data-id="${planned.id}">⏭ דלג על האימון היום</button>
    </div>`;
  } else if (done) {
    main = `<div class="card hero"><h2>כל הכבוד! 💪</h2><p>האימון של היום הושלם.</p>
      ${next ? `<p>הבא בתור: ${fmtDate(next.date)} · ${esc(next.title)}</p>` : ''}</div>`;
  } else {
    main = `<div class="card hero"><h2>יום מנוחה 😌</h2>
      ${next ? `<p>האימון הבא: ${fmtDate(next.date)} · ${esc(next.title)}</p>` : '<p>אין עוד אימונים מתוכננים השבוע.</p>'}
      <button class="btn" data-act="extra">בכל זאת להתאמן היום</button></div>`;
  }
  return `<header class="top"><h1>${hello}</h1></header>${flashHtml()}${weekCounter()}${main}
    <a class="btn ghost" href="#climb">🧗 רישום אימון טיפוס</a>`;
}

// ---------- פרטי תרגיל ----------
function viewExercise(id) {
  const e = ex(Number(id));
  if (!e) return `<header class="top">${backBtn()}<h1>תרגיל לא נמצא</h1></header>`;
  const hist = E.exerciseHistory(state, e.id);
  const alt = e.altId ? `<a href="#ex/${e.altId}">${esc(ex(e.altId).he)}</a>` : esc(e.altText);
  const chain = e.chain ? `<p><b>שרשרת:</b> ${CHAINS[e.chain].name}, שלב ${e.chainStep} מתוך ${CHAINS[e.chain].steps.length}</p>` : '';
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(e.en + ' exercise form')}`;
  return `<header class="top">${backBtn()}<h1>${esc(e.he)}</h1></header>
    <div class="card">
      <p class="en">${esc(e.en)}</p>
      <p class="cue">💡 ${esc(e.cue)}</p>
      <p><b>תחום:</b> ${esc(e.domainHe)} · <b>ציוד:</b> ${esc(e.equipment)}</p>
      <p><b>רמה:</b> ${['', 'מתחיל', 'בינוני', 'מתקדם', 'מטרה'][e.level]} ${wristBadge(e)}</p>
      ${e.wrist !== 'low' && e.altText ? `<p><b>חלופה ידידותית לשורש:</b> ${alt}</p>` : ''}
      ${chain}
      <a class="btn" href="${yt}" target="_blank" rel="noopener">▶ סרטוני הדגמה ביוטיוב</a>
    </div>
    <div class="card"><h3>היסטוריה</h3>
      ${hist.length ? hist.map(h => `<p><b>${fmtDate(h.date)}:</b> ${h.sets.map(s => fmtActual(e.id, s.actual)).join(', ')} <small>(${EFFORT[h.sets[h.sets.length - 1].effort] || ''})</small></p>`).join('') : '<p class="muted">עוד לא ביצעת את התרגיל הזה.</p>'}
    </div>`;
}

// ---------- אימון פעיל ----------
function startWorkout(w) {
  unlockAudio();
  E.refreshWorkout(state, w);
  w.targets = {};
  for (const it of w.items) w.targets[it.exId] = E.prescribe(state, it.exId, it.slot, w.id);
  w.status = 'active';
  w.startedAt = new Date().toISOString();
  state.active = { wid: w.id, i: 0, s: 0 };
  persist();
  go('#active');
}

function currentActive() {
  if (!state.active) return null;
  const w = state.workouts.find(x => x.id === state.active.wid);
  if (!w) { state.active = null; persist(); return null; }
  return w;
}

function prefill(w, it, s) {
  const t = w.targets[it.exId];
  const prev = w.sets.filter(x => x.exId === it.exId).pop();
  const a = { reps: t.reps, sec: t.sec, km: t.km, weight: t.weight ?? '' };
  if (prev && ex(it.exId).measure === 'reps_weight') a.weight = prev.actual.weight; // אותו משקל כמו בסט הקודם
  return a;
}

function viewActive() {
  const w = currentActive();
  if (!w) { go('#home'); return ''; }
  const { i, s } = state.active;
  if (i >= w.items.length) { go('#finish'); return ''; }
  const it = w.items[i];
  const e = ex(it.exId);
  const t = w.targets[it.exId];
  const a = prefill(w, it, s);
  const done = w.sets.filter(x => x.exId === it.exId);
  const lastEffort = done.length ? done[done.length - 1].effort : 'medium';
  const inputs = [];
  if (e.measure === 'reps' || e.measure === 'reps_weight') inputs.push(stepper('reps', 'חזרות', a.reps, 1));
  if (e.measure === 'reps_weight') inputs.push(stepper('weight', 'ק״ג', a.weight, 2.5));
  if (e.measure === 'time') inputs.push(stepper('sec', 'שניות', a.sec, 5));
  if (e.measure === 'distance') { inputs.push(stepper('km', 'ק״מ', a.km, 0.1)); inputs.push(stepper('min', 'דקות', '', 1)); }
  const pct = Math.round(100 * (i + s / t.sets) / w.items.length);
  return `<header class="top">${backBtn('למסך הבית', 'exit')}<h1>${esc(w.title)}</h1></header>
    <div class="progress"><span style="width:${pct}%"></span></div>
    <div class="card active">
      <div class="kicker">תרגיל ${i + 1} מתוך ${w.items.length} · סט ${s + 1} מתוך ${t.sets}</div>
      <h2><a href="#ex/${e.id}">${esc(e.he)} ⓘ</a></h2>
      <p class="cue">💡 ${esc(e.cue)}</p>
      <p class="target">יעד: ${fmtTarget(e.id, t)}</p>
      ${e.measure === 'time' ? `<button class="btn" data-act="hold" data-sec="${t.sec}">⏱ התחל טיימר ${t.sec} שנ׳</button><div id="hold" class="hold"></div>` : ''}
      <div class="inputs">${inputs.join('')}</div>
      <div class="effort">איך היה הסט?
        ${Object.entries(EFFORT).map(([k, v]) => `<button class="chip ${k === lastEffort ? 'on' : ''}" data-effort="${k}">${v}</button>`).join('')}
      </div>
      <button class="btn primary big" data-act="setdone">✓ סט בוצע</button>
      <div class="row2">
        <button class="btn ghost" data-act="prevex" ${i === 0 ? 'disabled' : ''}>→ הקודם</button>
        <button class="btn ghost" data-act="skipex">דלג על התרגיל ←</button>
      </div>
      ${done.length ? `<p class="muted">בוצע: ${done.map(x => fmtActual(e.id, x.actual)).join(' · ')}</p>` : ''}
    </div>
    <div id="rest"></div>`;
}
function stepper(name, label, val, step) {
  return `<label class="stepper"><span>${label}</span>
    <span class="sw"><button type="button" data-step="-${step}" data-for="${name}">−</button>
    <input inputmode="decimal" name="${name}" value="${esc(val)}">
    <button type="button" data-step="${step}" data-for="${name}">+</button></span></label>`;
}

function setDone() {
  unlockAudio();
  const w = currentActive();
  const { i, s } = state.active;
  const it = w.items[i];
  const actual = {};
  app.querySelectorAll('.inputs input').forEach(inp => {
    const v = inp.value.trim();
    actual[inp.name] = v === '' ? (inp.name === 'weight' || inp.name === 'min' ? null : 0) : Number(v);
  });
  const effort = app.querySelector('.effort .chip.on')?.dataset.effort || 'medium';
  w.sets.push({ exId: it.exId, set: s + 1, target: w.targets[it.exId], actual, effort, at: new Date().toISOString() });
  const t = w.targets[it.exId];
  let nextLabel;
  if (s + 1 >= t.sets) { state.active.i++; state.active.s = 0; nextLabel = w.items[i + 1] ? 'הבא: ' + ex(w.items[i + 1].exId).he : null; }
  else { state.active.s++; nextLabel = `סט ${s + 2} מתוך ${t.sets}`; }
  persist();
  stopHold();
  if (state.active.i >= w.items.length) { go('#finish'); return; }
  render();
  const e = ex(it.exId);
  const sec = e.measure === 'reps_weight' ? state.profile.restStrength : state.profile.restOther;
  startRest(sec, nextLabel);
}

function startRest(sec, label) {
  stopRest();
  const end = Date.now() + sec * 1000;
  restTimer = { end, label };
  tickRest();
  restTimer.iv = setInterval(tickRest, 250);
}
function tickRest() {
  const el = document.getElementById('rest');
  if (!restTimer || !el) { stopRest(); return; }
  const left = Math.max(0, Math.ceil((restTimer.end - Date.now()) / 1000));
  el.innerHTML = `<div class="rest"><div class="kicker">מנוחה</div><div class="clock">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</div>
    ${restTimer.label ? `<div>${esc(restTimer.label)}</div>` : ''}
    <div class="row2"><button class="btn ghost" data-act="rest+">+15 שנ׳</button><button class="btn" data-act="restskip">דלג</button></div></div>`;
  if (left <= 0) { beep(3); stopRest(); }
}
function stopRest() {
  if (restTimer?.iv) clearInterval(restTimer.iv);
  restTimer = null;
  const el = document.getElementById('rest'); if (el) el.innerHTML = '';
}
function startHold(sec) {
  unlockAudio(); stopHold();
  let left = sec + 3; // 3 שניות להתכונן
  const el = document.getElementById('hold');
  const tick = () => {
    if (!el.isConnected) return stopHold();
    el.textContent = left > sec ? `מתכוננים... ${left - sec}` : left > 0 ? `${left}` : 'סיימת! ✓';
    if (left === sec) beep(1);
    if (left === 0) { beep(2); stopHold(); const inp = app.querySelector('input[name=sec]'); if (inp) inp.value = sec; }
    left--;
  };
  tick(); holdTimer = setInterval(tick, 1000);
}
function stopHold() { if (holdTimer) clearInterval(holdTimer); holdTimer = null; }

// ביטול אימון שהתחיל: הוא חוזר להיות "מתוכנן" כאילו לא התחלנו, וסטים שנרשמו בו נמחקים
function cancelWorkout() {
  const w = currentActive();
  if (w) { w.status = 'planned'; w.sets = []; delete w.targets; delete w.startedAt; }
  state.active = null;
  stopRest();
  persist();
}
// יציאה מהאימון למסך הבית. אם עוד לא נרשם אף סט, האימון מבוטל (חוזר לתוכנית).
// אם כבר נרשמו סטים, הוא נשאר "בתהליך" ואפשר להמשיך אותו מהבית.
function exitWorkout() {
  const w = currentActive();
  if (w && !w.sets.length) cancelWorkout();
  stopRest();
  navStack.splice(0, navStack.length, '#home');
  location.replace('#home');
}
// דילוג: האימון עובר ליום הפנוי הבא השבוע, ואם אין כזה הוא מסומן "דולג"
function skipW(w) {
  const r = E.skipWorkout(state, w);
  persist();
  flash.push(r.movedTo ? `⏭ האימון עבר ל${fmtDate(r.movedTo)}` : '⏭ האימון סומן כדולג (אין יום פנוי השבוע)');
}

// ---------- סיום אימון ----------
function viewFinish() {
  const w = currentActive();
  if (!w) { go('#home'); return ''; }
  const mins = Math.max(1, Math.round((Date.now() - new Date(w.startedAt)) / 60000));
  const exDone = new Set(w.sets.map(s => s.exId)).size;
  return `<header class="top">${backBtn('לאימון', 'resume')}<h1>סיימת! 🎉</h1></header>
    <div class="card hero">
      <p>${exDone} תרגילים · ${w.sets.length} סטים · ${mins} דקות</p>
      <h3>איך היה האימון?</h3>
      <div class="effort big3">${[['easy', '😀 קל'], ['medium', '🙂 בסדר'], ['hard', '😮‍💨 קשה']].map(([k, v]) => `<button class="chip ${k === 'medium' ? 'on' : ''}" data-effort="${k}">${v}</button>`).join('')}</div>
      <label class="field">הערות (לא חובה)<textarea id="notes" rows="2" placeholder="למשל: השורש הרגיש טוב"></textarea></label>
      <button class="btn primary big" data-act="finish">שמור אימון</button>
      <button class="btn ghost" data-act="resume">חזרה לאימון</button>
    </div>`;
}
function finishWorkout() {
  const w = currentActive();
  w.rating = app.querySelector('.effort .chip.on')?.dataset.effort || 'medium';
  w.notes = app.querySelector('#notes').value.trim();
  w.status = 'done';
  w.finishedAt = new Date().toISOString();
  w.durationMin = Math.max(1, Math.round((Date.now() - new Date(w.startedAt)) / 60000));
  // תרגילים שלא בוצעו בכלל יורדים מהרשימה, כדי שההיסטוריה תהיה נכונה
  const doneIds = new Set(w.sets.map(s => s.exId));
  w.skippedItems = w.items.filter(it => !doneIds.has(it.exId)).map(it => it.exId);
  const msgs = E.applyChainProgress(state, w);
  state.active = null;
  persist();
  const ws = weekStartOf(today());
  const n = E.doneThisWeek(state, ws);
  flash.push(n >= 3 ? `יעד שבועי הושג! ${n}/3 🏆` : `נרשם! ${n}/3 השבוע`);
  flash.push(...msgs);
  go('#home');
}

// ---------- שבוע ----------
function viewWeek() {
  const ws = weekStartOf(today());
  const list = E.weekWorkouts(state, ws);
  const rows = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    const ws_ = list.filter(w => w.date === d);
    const isToday = d === today();
    rows.push(`<div class="day ${isToday ? 'today' : ''}">
      <div class="dname">${DAY_SHORT[i]}<small>${Number(d.slice(8))}/${Number(d.slice(5, 7))}</small></div>
      <div class="grow">${ws_.length ? ws_.map(w => `<a class="wk" href="#w/${w.id}">${locIcon(w.location)} ${esc(w.title)} ${statusBadge(w.status)}</a>`).join('') : `<span class="muted">${E.isGymDay(state.profile, d) ? 'מנוחה' : 'מנוחה (בית)'}</span>`}</div>
    </div>`);
  }
  return `<header class="top"><h1>השבוע שלי</h1></header>${flashHtml()}${weekCounter()}
    <div class="card week">${rows.join('')}</div>
    <button class="btn primary" data-act="ics">📅 ייצוא ליומן האייפון</button>
    <button class="btn ghost" data-act="regen">🔄 צור מחדש את האימונים שנותרו</button>
    <p class="muted small">אימון שפספסת עובר אוטומטית ליום הפנוי הבא באותו שבוע.</p>`;
}

// ---------- יומן חודשי ----------
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const ymOf = (y, m) => `${y}-${String(m).padStart(2, '0')}`; // m = 1..12
function monthWorkouts(ym) {
  const by = {};
  for (const w of state.workouts) if (w.date.startsWith(ym)) (by[w.date] ||= []).push(w);
  return by;
}
function dayMarks(list) {
  return list.map(w => w.status === 'done' ? `<span class="mk done">${locIcon(w.location)}</span>`
    : w.status === 'skipped' ? '<span class="mk skip">✕</span>'
    : '<span class="mk plan"></span>').join('');
}
function dayDetails(d) {
  const list = (monthWorkouts(d.slice(0, 7))[d] || []);
  const rows = list.map(w => `<a class="wk" href="#w/${w.id}">${locIcon(w.location)} ${esc(w.title)} ${statusBadge(w.status)}${w.durationMin && w.status === 'done' ? ` <small class="muted">${w.durationMin} דק׳</small>` : ''}</a>`).join('');
  return `<h3>${fmtDate(d)}</h3>${rows || `<p class="muted">${d < today() ? 'לא היה אימון ביום הזה' : 'אין אימון מתוכנן'}</p>`}`;
}
function viewMonth(arg) {
  const t = today();
  const ym = /^\d{4}-\d{2}$/.test(arg || '') ? arg : t.slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  const daysIn = new Date(y, m, 0).getDate();
  const lead = dow(`${ym}-01`);
  const prev = m === 1 ? ymOf(y - 1, 12) : ymOf(y, m - 1);
  const next = m === 12 ? ymOf(y + 1, 1) : ymOf(y, m + 1);
  const by = monthWorkouts(ym);
  const all = Object.values(by).flat();
  const done = all.filter(w => w.status === 'done');
  const skipped = all.filter(w => w.status === 'skipped').length;
  const count = loc => done.filter(w => w.location === loc).length;
  const sel = t.startsWith(ym) ? t : `${ym}-01`;
  let cells = DAY_SHORT.map(d => `<div class="dh">${d}</div>`).join('') + '<div></div>'.repeat(lead);
  for (let i = 1; i <= daysIn; i++) {
    const d = `${ym}-${String(i).padStart(2, '0')}`;
    const list = by[d] || [];
    const cls = ['cell', d === t ? 'today' : '', d === sel ? 'sel' : '', list.some(w => w.status === 'done') ? 'hasdone' : ''].join(' ');
    cells += `<button class="${cls}" data-day="${d}"><span class="dn">${i}</span><span class="mks">${dayMarks(list)}</span></button>`;
  }
  return `<header class="top"><h1>היומן שלי</h1></header>
    <div class="card month">
      <div class="mnav"><a href="#month/${prev}" class="btn ghost">→</a><h2>${MONTHS[m - 1]} ${y}</h2><a href="#month/${next}" class="btn ghost">←</a></div>
      <div class="grid">${cells}</div>
      <div class="legend"><span><span class="mk done">🏋️</span> בוצע</span><span><span class="mk skip">✕</span> דולג</span><span><span class="mk plan"></span> מתוכנן</span></div>
    </div>
    <div class="card" id="daydetail">${dayDetails(sel)}</div>
    <div class="card counter">
      <div><div class="big">${done.length}</div><small>בוצעו</small></div>
      <div><div class="big">${skipped}</div><small>דולגו</small></div>
      <div class="small">🏋️ ${count('gym')} · 🏠 ${count('home')} · 🧗 ${count('climb')}</div>
    </div>`;
}

function viewWorkout(id) {
  const w = state.workouts.find(x => x.id === id);
  if (!w) return `<header class="top">${backBtn()}<h1>לא נמצא</h1></header><p class="muted">האימון הזה כבר לא קיים.</p>`;
  const back = `<header class="top">${backBtn()}<h1>${esc(w.title)}</h1></header>`;
  if (w.location === 'climb') {
    return back + `<div class="card"><p>${fmtDate(w.date)} · ${w.climbType === 'lead' ? 'הובלה' : 'בולדר'} · ${w.durationMin} דק׳ · ${EFFORT[w.rating]}</p>${w.notes ? `<p>${esc(w.notes)}</p>` : ''}
      <button class="btn ghost danger" data-act="delw" data-id="${w.id}">מחק רישום</button></div>`;
  }
  let body = `<p>${fmtDate(w.date)} · ${locIcon(w.location)} ${locName(w.location)} ${statusBadge(w.status)}</p>`;
  if (w.status === 'done') {
    const byEx = {};
    for (const s of w.sets) (byEx[s.exId] ||= []).push(s);
    body += Object.entries(byEx).map(([id, sets]) => `<p><a href="#ex/${id}"><b>${esc(ex(+id).he)}</b></a>: ${sets.map(s => fmtActual(+id, s.actual)).join(', ')}</p>`).join('');
    body += `<p>תחושה: ${EFFORT[w.rating] || ''} · ${w.durationMin || '?'} דק׳</p>${w.notes ? `<p>📝 ${esc(w.notes)}</p>` : ''}`;
  } else {
    if (w.status === 'planned') E.refreshWorkout(state, w);
    body += `<div class="list">${w.items.map((it, i) => itemRow(w, it, i)).join('')}</div>`;
    if (w.status === 'planned') {
      const free = E.freeDaysThisWeek(state).filter(d => d !== w.date);
      body += `<button class="btn primary" data-act="start" data-id="${w.id}">▶ התחל עכשיו</button>`;
      if (free.length) body += `<label class="field">העבר ליום אחר<select data-act="move" data-id="${w.id}"><option value="">בחר יום</option>${free.map(d => `<option value="${d}">${fmtDate(d)}</option>`).join('')}</select></label>`;
      body += `<button class="btn ghost" data-act="skipw" data-id="${w.id}">⏭ דלג על האימון</button>`;
    }
  }
  return back + `<div class="card">${body}</div>`;
}

// ---------- רישום טיפוס ----------
function viewClimb() {
  const planned = state.workouts.find(w => w.date === today() && w.status === 'planned');
  return `<header class="top">${backBtn()}<h1>🧗 אימון טיפוס</h1></header>
    <div class="card" id="climbform">
      <label class="field">תאריך<input type="date" name="date" value="${today()}" max="${today()}"></label>
      <div class="field">סוג<div class="effort">
        <button class="chip on" data-pick="type" data-v="boulder">בולדר</button>
        <button class="chip" data-pick="type" data-v="lead">הובלה</button></div></div>
      <label class="field">משך (דקות)<input inputmode="numeric" name="min" value="90"></label>
      <div class="field">איך היה?<div class="effort">${Object.entries(EFFORT).map(([k, v]) => `<button class="chip ${k === 'medium' ? 'on' : ''}" data-pick="effort" data-v="${k}">${v}</button>`).join('')}</div></div>
      <label class="field">הערות<textarea name="notes" rows="2"></textarea></label>
      ${planned ? `<label class="check"><input type="checkbox" name="replace" checked> במקום האימון המתוכנן של היום</label>` : ''}
      <button class="btn primary big" data-act="saveclimb">שמור</button>
    </div>`;
}
function saveClimb() {
  const f = document.getElementById('climbform');
  const v = n => f.querySelector(`[name=${n}]`);
  const pickV = k => f.querySelector(`[data-pick=${k}].on`)?.dataset.v;
  const date = v('date').value || today();
  state.workouts.push({ id: uid(), date, location: 'climb', title: pickV('type') === 'lead' ? 'טיפוס הובלה' : 'טיפוס בולדר', climbType: pickV('type'), status: 'done', durationMin: Number(v('min').value) || 60, rating: pickV('effort'), notes: v('notes').value.trim(), items: [], sets: [], finishedAt: new Date().toISOString(), createdAt: Date.now() });
  if (v('replace')?.checked) {
    const p = state.workouts.find(w => w.date === today() && w.status === 'planned');
    if (p) p.status = 'skipped';
  }
  persist();
  flash.push(`נרשם! ${E.doneThisWeek(state, weekStartOf(today()))}/3 השבוע`);
  go('#home');
}

// ---------- פרופיל ----------
function viewProfile() {
  const p = state.profile;
  const bw = state.bodyWeight.slice().sort((a, b) => a.date.localeCompare(b.date));
  const chains = Object.entries(CHAINS).filter(([k]) => p.goals.includes(k)).map(([k, c]) => {
    const i = Math.min(p.progress?.[k] ?? 0, c.steps.length - 1);
    return `<p><b>${c.name}:</b> שלב ${i + 1}/${c.steps.length} · ${esc(ex(c.steps[i]).he)}</p>`;
  }).join('');
  return `<header class="top"><h1>פרופיל</h1></header>${flashHtml()}
    <div class="card" id="pform">
      <label class="field">שם<input name="name" value="${esc(p.name)}"></label>
      <div class="field">מטרות<div class="chips">${Object.entries(GOALS).map(([k, v]) => `<button class="chip ${p.goals.includes(k) ? 'on' : ''}" data-toggle="goal" data-v="${k}">${v}</button>`).join('')}</div></div>
      <div class="field">רמה<div class="chips">${Object.entries(LEVELS).map(([k, v]) => `<button class="chip ${p.level == k ? 'on' : ''}" data-pick="level" data-v="${k}">${v}</button>`).join('')}</div></div>
      <div class="field">ימי אימון קבועים (3)<div class="chips days">${DAY_SHORT.map((d, i) => `<button class="chip ${p.trainDays.includes(i) ? 'on' : ''}" data-toggle="day" data-v="${i}">${d}${p.homeDays.includes(i) ? ' 🏠' : ''}</button>`).join('')}</div><small class="muted">🏠 = אימון בבית בלי ציוד</small></div>
      <label class="field">שעת אימון (ליומן)<input type="time" name="hour" value="${p.hour}"></label>
      <div class="field">שורש כף היד<div class="chips col">${Object.entries(WRIST_MODES).map(([k, v]) => `<button class="chip ${p.wrist === k ? 'on' : ''}" data-pick="wrist" data-v="${k}">${v}</button>`).join('')}</div></div>
      <label class="field">מנוחה בין סטים כבדים (שניות)<input inputmode="numeric" name="restStrength" value="${p.restStrength}"></label>
      <label class="field">מנוחה בין סטים אחרים (שניות)<input inputmode="numeric" name="restOther" value="${p.restOther}"></label>
      <button class="btn primary" data-act="saveprofile">שמור שינויים</button>
    </div>
    <div class="card"><h3>התקדמות במיומנויות</h3>${chains || '<p class="muted">לא נבחרו מטרות מיומנות.</p>'}</div>
    <div class="card"><h3>משקל גוף</h3>
      ${sparkline(bw)}
      <div class="row2"><input inputmode="decimal" id="bwin" placeholder="משקל היום (ק״ג)"><button class="btn" data-act="addbw">הוסף</button></div>
      ${bw.slice(-5).reverse().map(b => `<p class="small">${fmtDate(b.date)}: ${b.kg} ק״ג</p>`).join('')}
    </div>
    <div class="card"><h3>גיבוי</h3>
      <p class="small muted">הנתונים שמורים רק בטלפון הזה. כדאי לגבות פעם בשבוע (למשל לקבצים או לאייקלאוד).</p>
      <button class="btn" data-act="export">⬇️ ייצוא גיבוי</button>
      <label class="btn ghost">⬆️ שחזור מגיבוי<input type="file" accept=".json,application/json" id="importfile" hidden></label>
      <button class="btn ghost danger" data-act="reset">מחיקת כל הנתונים</button>
    </div>
    <p class="muted small center">מאמן כושר · גרסה 1.4</p>`;
}
function sparkline(bw) {
  if (bw.length < 2) return '';
  const vals = bw.map(b => b.kg), min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 300},${60 - ((v - min) / span) * 50 - 5}`).join(' ');
  return `<svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>
    <p class="small muted">${min}–${max} ק״ג</p>`;
}
function saveProfile() {
  const f = document.getElementById('pform');
  const p = state.profile;
  const goals = [...f.querySelectorAll('[data-toggle=goal].on')].map(b => b.dataset.v);
  const days = [...f.querySelectorAll('[data-toggle=day].on')].map(b => +b.dataset.v);
  if (!goals.length) { alert('בחר לפחות מטרה אחת'); return; }
  if (days.length !== 3) { alert('בחר בדיוק 3 ימי אימון'); return; }
  p.name = f.querySelector('[name=name]').value.trim();
  p.goals = goals; p.trainDays = days;
  p.level = +f.querySelector('[data-pick=level].on').dataset.v;
  p.wrist = f.querySelector('[data-pick=wrist].on').dataset.v;
  p.hour = f.querySelector('[name=hour]').value || '18:00';
  p.restStrength = +f.querySelector('[name=restStrength]').value || 90;
  p.restOther = +f.querySelector('[name=restOther]').value || 60;
  persist();
  flash.push('נשמר ✓ (שינויים בימים ובמטרות ייכנסו לתוקף מהשבוע הבא, או לחץ "צור מחדש" במסך השבוע)');
  render();
}

// ---------- שאלון פתיחה ----------
function viewOnboarding() {
  onboard ||= { step: 0, name: '', goals: ['mass', 'run', 'oap', 'fl', 'climb'], level: 1, pullups: 3, trainDays: [0, 2, 4], hour: '18:00', wrist: 'sensitive', weight: '' };
  const o = onboard;
  const steps = [
    () => `<h2>ברוך הבא למאמן הכושר שלך 💪</h2>
      <p>כמה שאלות קצרות כדי להתאים לך את האימונים.</p>
      <label class="field">איך לקרוא לך?<input name="name" value="${esc(o.name)}" placeholder="שם"></label>`,
    () => `<h2>מה המטרות שלך?</h2><p class="muted">אפשר לבחור כמה</p>
      <div class="chips col">${Object.entries(GOALS).map(([k, v]) => `<button class="chip ${o.goals.includes(k) ? 'on' : ''}" data-toggle="goal" data-v="${k}">${v}</button>`).join('')}</div>`,
    () => `<h2>מה הרמה שלך?</h2>
      <div class="chips col">${Object.entries(LEVELS).map(([k, v]) => `<button class="chip ${o.level == k ? 'on' : ''}" data-pick="level" data-v="${k}">${v}</button>`).join('')}</div>
      <label class="field">כמה מתח נקיים ברצף אתה עושה היום?<input inputmode="numeric" name="pullups" value="${o.pullups}"></label>`,
    () => `<h2>מתי מתאמנים?</h2><p class="muted">בחר 3 ימים. א׳–ה׳ בחדר כושר, ו׳–ש׳ בבית בלי ציוד 🏠</p>
      <div class="chips days">${DAY_SHORT.map((d, i) => `<button class="chip ${o.trainDays.includes(i) ? 'on' : ''}" data-toggle="day" data-v="${i}">${d}${i >= 5 ? ' 🏠' : ''}</button>`).join('')}</div>
      <label class="field">באיזו שעה בדרך כלל?<input type="time" name="hour" value="${o.hour}"></label>`,
    () => `<h2>שורש כף היד</h2><p class="muted">המאמן יימנע מתרגילים שמעמיסים על השורש ויציע חלופות.</p>
      <div class="chips col">${Object.entries(WRIST_MODES).map(([k, v]) => `<button class="chip ${o.wrist === k ? 'on' : ''}" data-pick="wrist" data-v="${k}">${v}</button>`).join('')}</div>
      <label class="field">משקל גוף נוכחי (ק״ג, לא חובה)<input inputmode="decimal" name="weight" value="${esc(o.weight)}"></label>`,
  ];
  const last = o.step === steps.length - 1;
  return `<div class="onboard">
    <div class="progress"><span style="width:${(o.step + 1) / steps.length * 100}%"></span></div>
    <div class="card" id="obform">${steps[o.step]()}</div>
    <div class="row2">
      ${o.step ? '<button class="btn ghost" data-act="obback">→ חזרה</button>' : '<span></span>'}
      <button class="btn primary" data-act="obnext">${last ? 'בואו נתחיל! 🚀' : 'הבא ←'}</button>
    </div></div>`;
}
function readOnboard() {
  const f = document.getElementById('obform');
  const o = onboard;
  const val = n => f.querySelector(`[name=${n}]`)?.value;
  if (val('name') !== undefined) o.name = val('name').trim();
  if (val('pullups') !== undefined) o.pullups = Math.max(0, parseInt(val('pullups')) || 0);
  if (val('hour') !== undefined) o.hour = val('hour') || '18:00';
  if (val('weight') !== undefined) o.weight = val('weight').trim();
  if (f.querySelector('[data-toggle=goal]')) o.goals = [...f.querySelectorAll('[data-toggle=goal].on')].map(b => b.dataset.v);
  if (f.querySelector('[data-toggle=day]')) o.trainDays = [...f.querySelectorAll('[data-toggle=day].on')].map(b => +b.dataset.v);
  if (f.querySelector('[data-pick=level]')) o.level = +f.querySelector('[data-pick=level].on').dataset.v;
  if (f.querySelector('[data-pick=wrist]')) o.wrist = f.querySelector('[data-pick=wrist].on').dataset.v;
}
function obNext() {
  readOnboard();
  const o = onboard;
  if (o.step === 1 && !o.goals.length) return alert('בחר לפחות מטרה אחת');
  if (o.step === 3 && o.trainDays.length !== 3) return alert('בחר בדיוק 3 ימים');
  if (o.step < 4) { o.step++; render(); return; }
  state = emptyState();
  state.profile = {
    name: o.name, goals: o.goals, level: o.level, pullups: o.pullups, trainDays: o.trainDays.sort(),
    homeDays: [5, 6], hour: o.hour, wrist: o.wrist, restStrength: 90, restOther: 60,
    progress: E.initialProgress(o.pullups, o.level), createdAt: new Date().toISOString(),
  };
  const kg = parseFloat(o.weight);
  if (kg) state.bodyWeight.push({ date: today(), kg });
  E.ensureWeek(state);
  persist();
  requestPersist();
  onboard = null;
  flash.push('התוכנית השבועית שלך מוכנה! 🎯');
  go('#home');
}

// ---------- ניתוב ----------
function render() {
  stopHold();
  const hash = location.hash.slice(1) || 'home';
  const [route, arg] = hash.split('/');
  if (!state.profile) { nav.hidden = true; app.innerHTML = viewOnboarding(); return; }
  nav.hidden = route === 'active' || route === 'finish';
  const views = { home: viewHome, ex: () => viewExercise(arg), active: viewActive, finish: viewFinish, week: viewWeek, month: () => viewMonth(arg), w: () => viewWorkout(arg), climb: viewClimb, profile: viewProfile };
  // אם יש אימון פעיל, תמיד מאפשרים לחזור אליו
  const html = (views[route] || viewHome)();
  if (html) app.innerHTML = html;
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + route));
  if (route === 'active' && restTimer) tickRest();
  window.scrollTo(0, 0);
}

function daily() {
  if (!state.profile) return;
  const notes = E.rescheduleMissed(state);
  // אימון שהתחיל ולא נגמר אתמול נסגר ונשמר כפי שהוא
  const act = state.active && state.workouts.find(w => w.id === state.active.wid);
  if (act && act.date < today()) {
    act.status = act.sets.length ? 'done' : 'planned';
    act.finishedAt ||= new Date().toISOString();
    state.active = null;
  }
  E.ensureWeek(state);
  flash.push(...notes);
  persist();
}

// ---------- אירועים ----------
app.addEventListener('click', async e => {
  const t = e.target.closest('button, [data-act]');
  if (!t) return;
  // צ'יפים: בחירה יחידה או מרובה
  if (t.dataset.pick) { t.parentElement.querySelectorAll(`[data-pick=${t.dataset.pick}]`).forEach(b => b.classList.toggle('on', b === t)); return; }
  if (t.dataset.day) {
    app.querySelectorAll('.cell.sel').forEach(c => c.classList.remove('sel'));
    t.classList.add('sel');
    document.getElementById('daydetail').innerHTML = dayDetails(t.dataset.day);
    return;
  }
  if (t.dataset.toggle) { t.classList.toggle('on'); return; }
  if (t.dataset.effort) { t.parentElement.querySelectorAll('[data-effort]').forEach(b => b.classList.toggle('on', b === t)); return; }
  if (t.dataset.step) {
    const inp = app.querySelector(`input[name=${t.dataset.for}]`);
    const step = Number(t.dataset.step);
    inp.value = Math.max(0, round1((Number(inp.value) || 0) + step));
    return;
  }
  const act = t.dataset.act;
  const w = t.dataset.id && state.workouts.find(x => x.id === t.dataset.id);
  switch (act) {
    case 'back': goBack(); break;
    case 'exit': exitWorkout(); break;
    case 'cancelw': {
      const cw = currentActive();
      if (cw?.sets.length && !confirm(`לבטל את האימון? ${cw.sets.length} הסטים שנרשמו יימחקו.`)) break;
      cancelWorkout(); flash.push('האימון בוטל וחזר לתוכנית'); render(); break;
    }
    case 'start': if (state.active) { go('#active'); break; } startWorkout(w); break;
    case 'surprise': {
      const r = E.surpriseSwap(state, w); persist();
      flash.push(r ? `🎁 הפתעה! ${ex(r.from).he} הוחלף ב${ex(r.to).he}` : 'אין כרגע הפתעה זמינה');
      render(); break;
    }
    case 'extra': {
      const nw = E.generateWorkout(state, today(), { extra: true });
      state.workouts.push(nw); persist(); render(); break;
    }
    case 'setdone': setDone(); break;
    case 'skipex': state.active.i++; state.active.s = 0; persist(); stopRest(); render(); break;
    case 'prevex': state.active.i = Math.max(0, state.active.i - 1); state.active.s = 0; persist(); stopRest(); render(); break;
    case 'rest+': if (restTimer) restTimer.end += 15000; break;
    case 'restskip': stopRest(); break;
    case 'hold': startHold(+t.dataset.sec); break;
    case 'finish': finishWorkout(); break;
    case 'resume': { const cw = currentActive(); state.active.i = Math.max(0, cw.items.length - 1); state.active.s = 0; persist(); go('#active'); break; }
    case 'ics': {
      const ws = weekStartOf(today());
      const list = E.weekWorkouts(state, ws).filter(x => x.status === 'planned' && x.location !== 'climb');
      if (!list.length) { flash.push('אין אימונים מתוכננים לייצוא'); render(); break; }
      await shareOrDownload(`workouts-${ws}.ics`, 'text/calendar', buildIcs(list, state.profile.hour));
      break;
    }
    case 'regen': if (confirm('ליצור מחדש את כל האימונים שעוד לא בוצעו השבוע?')) { E.regenerateWeek(state); persist(); flash.push('נוצרו אימונים חדשים 🔄'); render(); } break;
    case 'skipw': {
      skipW(w);
      if ((location.hash.slice(1) || 'home').startsWith('home')) render(); else goBack();
      break;
    }
    case 'delw': if (confirm('למחוק?')) { state.workouts = state.workouts.filter(x => x !== w); persist(); goBack(); } break;
    case 'saveclimb': saveClimb(); break;
    case 'saveprofile': saveProfile(); break;
    case 'addbw': {
      const kg = parseFloat(document.getElementById('bwin').value);
      if (!kg) break;
      state.bodyWeight = state.bodyWeight.filter(b => b.date !== today());
      state.bodyWeight.push({ date: today(), kg }); persist(); render(); break;
    }
    case 'export': await shareOrDownload(`fitness-backup-${today()}.json`, 'application/json', JSON.stringify(state, null, 1)); break;
    case 'reset': if (confirm('למחוק את כל הנתונים? אי אפשר לבטל.') && confirm('בטוח? כדאי לייצא גיבוי קודם.')) { localStorage.clear(); state = emptyState(); go('#home'); render(); } break;
    case 'obnext': obNext(); break;
    case 'obback': readOnboard(); onboard.step--; render(); break;
  }
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.act === 'move' && t.value) {
    const w = state.workouts.find(x => x.id === t.dataset.id);
    E.moveWorkout(state, w, t.value); persist();
    flash.push(`הועבר ל${fmtDate(t.value)}`); go('#week');
  }
  if (t.id === 'importfile' && t.files[0]) {
    t.files[0].text().then(txt => {
      try {
        const obj = JSON.parse(txt);
        if (!validateBackup(obj)) throw new Error('bad');
        if (!confirm('השחזור יחליף את כל הנתונים הנוכחיים. להמשיך?')) return;
        state = obj; persist(); flash.push('הגיבוי שוחזר ✓'); daily(); render();
      } catch (err) { alert('הקובץ לא נראה כמו גיבוי תקין של האפליקציה'); }
    });
  }
});

window.addEventListener('hashchange', () => { trackNav(); render(); });

// החלקה מקצה המסך פנימה = חזרה (כמו באפליקציות של אייפון)
let swipe = null;
document.addEventListener('touchstart', e => {
  const t = e.touches[0];
  const edge = 30;
  swipe = (t.clientX > innerWidth - edge || t.clientX < edge) ? { x: t.clientX, y: t.clientY, fromRight: t.clientX > innerWidth / 2 } : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!swipe) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - swipe.x, dy = Math.abs(t.clientY - swipe.y);
  const s = swipe; swipe = null;
  if (dy > 60 || Math.abs(dx) < 80 || (s.fromRight ? dx > 0 : dx < 0)) return;
  const btn = app.querySelector('header .back') || app.querySelector('[data-act=obback]');
  if (btn) btn.click();
}, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { daily(); if (!location.hash.startsWith('#active')) render(); } });

daily();
render();

// עדכונים: בודקים אם יש גרסה חדשה בכל פתיחה ובכל חזרה לאפליקציה,
// וכשהגרסה החדשה מוכנה טוענים מחדש (אבל לא באמצע אימון).
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    if (location.hash.startsWith('#active') || location.hash.startsWith('#finish')) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
