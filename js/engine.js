// "המוח" של המאמן: יצירת אימונים, תוכנית שבועית, העברת אימון שהוחמץ,
// התקדמות הדרגתית לפי היסטוריה ותחושת מאמץ, והגנה על שורש כף היד.
// הכל מבוסס חוקים (בלי AI), ורץ מקומית בטלפון.
import { EXERCISES } from '../data/exercises.js';
import { today, addDays, dow, weekStartOf, diffDays, uid, round1, DAY_NAMES } from './util.js';

export const byId = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
export const ex = id => byId[id];

export const GOALS = {
  mass: 'מסת שריר',
  run: 'סיבולת ריצה',
  oap: 'מתח ביד אחת',
  fl: 'פרונט לבר',
  climb: 'תמיכה בטיפוס',
};
export const LEVELS = { 1: 'מתחיל', 2: 'בינוני', 3: 'מתקדם' };
export const WRIST_MODES = {
  ok: 'בסדר, בלי כאב',
  sensitive: 'רגיש (נמנעים מעומס גבוה)',
  flare: 'דלקת פעילה (נמנעים מעומס בינוני וגבוה)',
};
export const EFFORT = { easy: 'קל', medium: 'בינוני', hard: 'קשה' };

// מאגרי תרגילים לפי "משבצת" באימון
export const SLOTS = {
  warmWrist: [71],
  mobility: [65, 66, 67, 68, 69],
  lower: [1, 2, 3, 4, 11, 12, 13],
  lowerAcc: [14, 15, 47, 48, 49],
  push: [5, 6, 7, 40, 42, 43, 44],
  pull: [8, 9, 10, 25],
  acc: [16, 17, 18, 19],
  climb: [61, 62, 63, 64, 41],
  core: [32, 33, 51, 52, 53, 54],
  carry: [20],
  homeLegs: [45, 46, 47, 48, 49, 50],
  homePush: [42, 43, 44],
  homeCore: [33, 51, 52, 53, 54],
  cond: [55, 46, 70],
  run: [56, 57, 58, 59, 60],
};
const NO_PROGRESS_SLOTS = new Set(['warmWrist', 'mobility']);

// שרשראות מיומנות: כל שלב הוא תרגיל, ועולים שלב כשמגיעים ליעד
export const CHAINS = {
  oap: { name: 'מתח ביד אחת', goal: 'oap', steps: [21, 22, 23, 24, 26, 27, 28, 29, 30, 31] },
  fl: { name: 'פרונט לבר', goal: 'fl', steps: [32, 33, 34, 35, 36, 37, 38, 39] },
};
// מתי "מסיימים" שלב ועוברים לבא
const GRAD = {
  21: { sec: 45 }, 22: { reps: 12 }, 23: { reps: 6 }, 24: { reps: 10 }, 26: { weight: 15 },
  27: { reps: 6 }, 28: { reps: 5 }, 29: { reps: 4 }, 30: { reps: 4 },
  32: { reps: 12 }, 33: { sec: 45 }, 34: { sec: 20 }, 35: { reps: 8 }, 36: { sec: 15 },
  37: { sec: 12 }, 38: { sec: 10 },
};

// מבנה האימונים. כל שורה = משבצת אחת
const FOCUS = {
  upper: { title: 'מתח ופלג גוף עליון', location: 'gym', slots: ['warmWrist', 'mobility', 'chain:oap', 'pull', 'push', 'acc', 'climb', 'core'] },
  lower: { title: 'רגליים ופרונט לבר', location: 'gym', slots: ['warmWrist', 'mobility', 'chain:fl', 'lower', 'lowerAcc', 'pull', 'push', 'core'] },
  full: { title: 'גוף מלא ותמיכה בטיפוס', location: 'gym', slots: ['warmWrist', 'mobility', 'chain:auto', 'lower', 'push', 'pull', 'climb', 'climb', 'carry'] },
  run: { title: 'ריצה וליבה', location: 'home', slots: ['warmWrist', 'mobility', 'run', 'homeLegs', 'homeCore', 'homeCore', 'mobility'] },
  bw: { title: 'משקל גוף בבית', location: 'home', slots: ['warmWrist', 'mobility', 'homeLegs', 'homePush', 'homeLegs', 'homeCore', 'cond', 'cond', 'mobility'] },
};
export const focusTitle = f => FOCUS[f]?.title || 'אימון';

// ברירות מחדל לכל תרגיל (סטים, חזרות, שניות, ק"מ)
const DEF = {
  20: { sets: 3, sec: 40 },
  21: { sets: 3, sec: 20 }, 22: { sets: 3, reps: 8 }, 23: { sets: 3, reps: 3 }, 24: { sets: 4, reps: 5 },
  26: { sets: 4, reps: 5, weight: 5 }, 27: { sets: 4, reps: 3 }, 28: { sets: 4, reps: 3 }, 29: { sets: 4, reps: 2 },
  30: { sets: 4, reps: 2 }, 31: { sets: 4, reps: 1 },
  32: { sets: 3, reps: 8 }, 33: { sets: 3, sec: 20 }, 34: { sets: 4, sec: 8 }, 35: { sets: 3, reps: 5 },
  36: { sets: 4, sec: 8 }, 37: { sets: 4, sec: 6 }, 38: { sets: 4, sec: 5 }, 39: { sets: 4, sec: 5 },
  40: { sets: 3, reps: 8 }, 41: { sets: 3, sec: 20 }, 42: { sets: 3, reps: 10 }, 43: { sets: 3, reps: 8 },
  44: { sets: 3, reps: 6 }, 45: { sets: 3, reps: 20 }, 46: { sets: 3, reps: 12 }, 47: { sets: 3, reps: 10 },
  48: { sets: 3, reps: 6 }, 49: { sets: 3, reps: 10 }, 50: { sets: 3, sec: 40 }, 51: { sets: 3, sec: 40 },
  52: { sets: 3, sec: 30 }, 53: { sets: 3, sec: 30 }, 54: { sets: 3, reps: 10 }, 55: { sets: 3, reps: 10 },
  56: { sets: 1, km: 3 }, 57: { sets: 6, km: 0.4 }, 58: { sets: 1, km: 3 }, 59: { sets: 1, km: 5 }, 60: { sets: 8, sec: 10 },
  61: { sets: 3, sec: 10 }, 62: { sets: 3, reps: 8 }, 63: { sets: 3, reps: 12, weight: 2.5 }, 64: { sets: 3, reps: 15, weight: 1 },
  65: { sets: 2, sec: 45 }, 66: { sets: 1, reps: 6 }, 67: { sets: 1, reps: 8 }, 68: { sets: 1, reps: 8 },
  69: { sets: 2, sec: 45 }, 70: { sets: 3, sec: 30 }, 71: { sets: 1, reps: 10 },
};
const SETS_PROGRESS = new Set([57, 60]); // כאן מוסיפים חזרה (סט) ולא מאריכים

export function isGymDay(profile, date) {
  return !profile.homeDays.includes(dow(date));
}

// ---------- שורש כף היד ----------
export function wristAllowed(id, mode) {
  const w = ex(id).wrist;
  if (mode === 'ok') return true;
  if (mode === 'flare') return w === 'low';
  return w !== 'high';
}
function locationOk(id, location, slot) {
  const l = ex(id).location;
  if (location === 'gym') return l === 'gym' || l === 'any';
  return l === 'any' || (l === 'outside' && slot === 'run');
}
// אם התרגיל אסור לשורש, מנסים את החלופה מהספרייה
export function wristSafe(id, mode, location, slot) {
  if (wristAllowed(id, mode)) return id;
  const alt = ex(id).altId;
  if (alt && byId[alt] && wristAllowed(alt, mode) && locationOk(alt, location, slot)) return alt;
  return null;
}

// ---------- היסטוריה ----------
function lastUsedMap(state, excludeWid) {
  const m = {};
  for (const w of state.workouts) {
    if (w.id === excludeWid || w.status === 'skipped' || !w.items) continue;
    for (const it of w.items) if (!m[it.exId] || m[it.exId] < w.date) m[it.exId] = w.date;
  }
  return m;
}
export function everPerformed(state, id) {
  return state.workouts.some(w => w.status === 'done' && w.sets?.some(s => s.exId === id));
}
export function exerciseHistory(state, id, limit = 5) {
  return state.workouts
    .filter(w => w.status === 'done' && w.sets?.some(s => s.exId === id))
    .sort((a, b) => (b.finishedAt || b.date).localeCompare(a.finishedAt || a.date))
    .slice(0, limit)
    .map(w => ({ date: w.date, sets: w.sets.filter(s => s.exId === id) }));
}

// ---------- בחירת תרגילים ----------
function pick(pool, ctx) {
  const { state, profile, used, location, slot, date, lastUsed } = ctx;
  const cands = [];
  for (const raw of pool) {
    const id = wristSafe(raw, profile.wrist, location, slot);
    if (!id || used.has(id) || cands.includes(id)) continue;
    if (!locationOk(id, location, slot)) continue;
    const e = ex(id);
    if (e.level >= 4 || e.level > profile.level + 1) continue;
    cands.push(id);
  }
  if (!cands.length) return null;
  // ציון: כמה זמן לא עשינו את התרגיל + קצת אקראיות = גיוון
  let best = null, bestScore = -Infinity;
  for (const id of cands) {
    const last = lastUsed[id];
    const gap = last ? Math.min(30, Math.abs(diffDays(last, date))) : 40;
    const score = gap + Math.random() * 8;
    if (score > bestScore) { bestScore = score; best = id; }
  }
  return best;
}

function chainId(state, chain) {
  const p = state.profile.progress || {};
  const steps = CHAINS[chain].steps;
  return steps[Math.min(p[chain] ?? 0, steps.length - 1)];
}
function chainItem(state, chain, location) {
  let id = chainId(state, chain);
  const safe = wristSafe(id, state.profile.wrist, location, 'chain');
  if (!safe) {
    // בזמן דלקת: יורדים לשלב קודם שבטוח לשורש
    const steps = CHAINS[chain].steps;
    for (let i = steps.indexOf(id) - 1; i >= 0; i--) if (wristAllowed(steps[i], state.profile.wrist)) { id = steps[i]; break; }
  } else id = safe;
  return { exId: id, slot: 'chain', chain };
}

function nextFocus(state, location, date, goals) {
  const order = location === 'gym' ? ['upper', 'lower', 'full'] : (goals.includes('run') ? ['run', 'bw'] : ['bw']);
  const prev = state.workouts
    .filter(w => w.location === location && w.status !== 'skipped' && w.date <= date && w.focus)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0))
    .pop();
  if (!prev) return order[0];
  const i = order.indexOf(prev.focus);
  return order[(i + 1) % order.length];
}

function buildItems(state, location, focus, date, excludeWid) {
  const profile = state.profile;
  const goals = profile.goals;
  const lastUsed = lastUsedMap(state, excludeWid);
  const used = new Set();
  const items = [];
  const ctxBase = { state, profile, used, location, date, lastUsed };
  for (let slot of FOCUS[focus].slots) {
    if (slot.startsWith('chain:')) {
      let chain = slot.split(':')[1];
      if (chain === 'auto') {
        const opts = ['oap', 'fl'].filter(c => goals.includes(c));
        chain = opts.length ? opts.sort((a, b) => (lastChain(state, a) || '').localeCompare(lastChain(state, b) || ''))[0] : null;
      }
      if (chain && goals.includes(chain)) {
        const it = chainItem(state, chain, location);
        if (!used.has(it.exId)) { items.push(it); used.add(it.exId); }
        continue;
      }
      slot = chain === 'fl' ? 'core' : 'pull';
    }
    if (slot === 'climb' && !goals.includes('climb')) slot = 'acc';
    const pool = slot === 'pull' && !goals.includes('oap') ? [...SLOTS.pull, 24] : SLOTS[slot];
    const id = pick(pool, { ...ctxBase, slot });
    if (id) { items.push({ exId: id, slot }); used.add(id); }
  }
  // מסת שריר: מוסיפים תרגיל עזר באימוני חדר כושר
  if (goals.includes('mass') && location === 'gym' && items.length < 10) {
    const id = pick(SLOTS.acc, { ...ctxBase, slot: 'acc' });
    if (id) { items.push({ exId: id, slot: 'acc' }); used.add(id); }
  }
  return items;
}
function lastChain(state, chain) {
  return state.workouts.filter(w => w.items?.some(i => i.chain === chain)).map(w => w.date).sort().pop();
}

export function generateWorkout(state, date, opts = {}) {
  const location = isGymDay(state.profile, date) ? 'gym' : 'home';
  const focus = opts.focus || nextFocus(state, location, date, state.profile.goals);
  return {
    id: uid(), date, location, focus, title: FOCUS[focus].title, status: 'planned',
    items: buildItems(state, location, focus, date), sets: [], surpriseUsed: false,
    createdAt: Date.now(), extra: !!opts.extra,
  };
}

// לפני התחלה: מעדכנים שלב בשרשרת ומצב שורש כף היד (אולי השתנו מאז התכנון)
export function refreshWorkout(state, w) {
  if (w.status !== 'planned' || !w.items) return;
  const mode = state.profile.wrist;
  const used = new Set();
  const lastUsed = lastUsedMap(state, w.id);
  w.items = w.items.map(it => {
    let out = it;
    if (it.chain) out = chainItem(state, it.chain, w.location);
    else if (!wristAllowed(it.exId, mode)) {
      const alt = wristSafe(it.exId, mode, w.location, it.slot);
      const id = alt && !used.has(alt) ? alt
        : pick(SLOTS[it.slot] || [], { state, profile: state.profile, used: new Set([...used, ...w.items.map(i => i.exId)]), location: w.location, date: w.date, lastUsed, slot: it.slot });
      out = id ? { ...it, exId: id } : null;
    }
    if (out) used.add(out.exId);
    return out;
  }).filter(Boolean);
}

// "הפתעה": מחליפים תרגיל אחד בתרגיל שעוד לא עשית
export function surpriseSwap(state, w) {
  if (w.surpriseUsed) return null;
  const swappable = w.items.map((it, i) => ({ it, i })).filter(({ it }) => !it.chain && !NO_PROGRESS_SLOTS.has(it.slot) && SLOTS[it.slot]);
  const inWorkout = new Set(w.items.map(i => i.exId));
  const lastUsed = lastUsedMap(state, w.id);
  const options = [];
  for (const { it, i } of swappable) {
    for (const raw of SLOTS[it.slot]) {
      const id = wristSafe(raw, state.profile.wrist, w.location, it.slot);
      if (!id || inWorkout.has(id) || !locationOk(id, w.location, it.slot) || ex(id).level >= 4) continue;
      const unseen = !everPerformed(state, id);
      options.push({ i, id, score: (unseen ? 100 : 0) + (lastUsed[id] ? Math.min(30, Math.abs(diffDays(lastUsed[id], w.date))) : 50) + Math.random() * 20 });
    }
  }
  if (!options.length) return null;
  options.sort((a, b) => b.score - a.score);
  const choice = options[0];
  const old = w.items[choice.i].exId;
  w.items[choice.i] = { ...w.items[choice.i], exId: choice.id, surprise: true };
  w.surpriseUsed = true;
  return { from: old, to: choice.id };
}

// ---------- מרשם: כמה לעשות היום ----------
function base(state, id) {
  const e = ex(id);
  const d = DEF[id] || {};
  const t = { sets: d.sets ?? 3 };
  if (e.measure === 'reps' || e.measure === 'reps_weight') t.reps = d.reps ?? 10;
  if (e.measure === 'reps_weight') t.weight = d.weight ?? null;
  if (e.measure === 'time') t.sec = d.sec ?? 30;
  if (e.measure === 'distance') { t.km = d.km ?? 3; }
  if (id === 24) t.reps = Math.max(2, Math.round((state.profile.pullups || 3) * 0.6));
  if (state.profile.level === 1 && t.sets > 3) t.sets = 3;
  return t;
}
const metric = e => e.measure === 'time' ? 'sec' : e.measure === 'distance' ? 'km' : 'reps';

export function lastPerformance(state, id, beforeWid) {
  const w = state.workouts
    .filter(w => w.id !== beforeWid && w.status === 'done' && w.sets?.some(s => s.exId === id))
    .sort((a, b) => (a.finishedAt || a.date).localeCompare(b.finishedAt || b.date)).pop();
  if (!w) return null;
  const sets = w.sets.filter(s => s.exId === id);
  return { date: w.date, sets, target: sets[0].target, effort: sets[sets.length - 1].effort || 'medium' };
}

export function progressTarget(id, target, sets, effort) {
  const e = ex(id);
  const m = metric(e);
  const t = { ...target };
  const achieved = sets.length >= t.sets && sets.every(s => (s.actual?.[m] ?? 0) >= (t[m] ?? 0));
  const lastWeight = sets.map(s => s.actual?.weight).filter(x => x != null && x !== '').pop();
  if (e.measure === 'reps_weight' && lastWeight != null) t.weight = Number(lastWeight);
  if (!achieved || effort === 'hard') {
    if (!achieved && effort === 'hard') {
      if (m === 'reps') t.reps = Math.max(1, t.reps - 1);
      if (m === 'sec') t.sec = Math.max(3, Math.round(t.sec * 0.9));
      if (m === 'km') t.km = Math.max(0.4, round1(t.km * 0.9));
    }
    return t;
  }
  const easy = effort === 'easy';
  if (SETS_PROGRESS.has(id)) { t.sets = Math.min(12, t.sets + 1); return t; }
  if (e.measure === 'reps_weight') {
    const step = easy ? 2 : 1;
    if (t.weight != null && t.reps + step > 12) { t.weight = round1(t.weight + 2.5); t.reps = 8; }
    else t.reps = Math.min(12, t.reps + step);
  } else if (m === 'reps') {
    t.reps += easy ? (t.reps <= 5 ? 1 : 2) : 1;
  } else if (m === 'sec') {
    t.sec += easy ? Math.max(2, Math.round(t.sec * 0.15)) : Math.max(1, Math.round(t.sec * 0.08));
  } else if (m === 'km') {
    t.km = round1(t.km * (easy ? 1.1 : 1.05));
  }
  return t;
}

export function prescribe(state, id, slot, wid) {
  const b = base(state, id);
  if (NO_PROGRESS_SLOTS.has(slot) && ex(id).domain === 'mobility') return b;
  const last = lastPerformance(state, id, wid);
  if (!last || !last.target) return b;
  return progressTarget(id, last.target, last.sets, last.effort);
}

export function graduates(id, t) {
  const g = GRAD[id];
  if (!g) return false;
  return Object.entries(g).every(([k, v]) => (t[k] ?? 0) >= v);
}

// בסוף אימון: בודקים אם עלית שלב בשרשרת
export function applyChainProgress(state, w) {
  const msgs = [];
  state.profile.progress ||= {};
  for (const it of w.items) {
    if (!it.chain) continue;
    const sets = w.sets.filter(s => s.exId === it.exId);
    if (!sets.length) continue;
    const effort = sets[sets.length - 1].effort;
    const next = progressTarget(it.exId, sets[0].target, sets, effort);
    const steps = CHAINS[it.chain].steps;
    const cur = steps.indexOf(it.exId);
    if (effort !== 'hard' && graduates(it.exId, next) && cur >= (state.profile.progress[it.chain] ?? 0) && cur < steps.length - 1) {
      state.profile.progress[it.chain] = cur + 1;
      msgs.push(`עלית שלב ב${CHAINS[it.chain].name}! הבא בתור: ${ex(steps[cur + 1]).he}`);
    }
  }
  return msgs;
}

export function initialProgress(pullups, level) {
  const p = pullups || 0;
  const oap = p === 0 ? 2 : p < 8 ? 3 : p < 13 ? 4 : 5; // אינדקסים בשרשרת
  const fl = p >= 5 ? 2 : level >= 2 ? 1 : 0;
  return { oap, fl };
}

// הערכת משך באימון (דקות)
export function estimateMinutes(state, w) {
  const p = state.profile;
  let sec = 0;
  for (const it of w.items) {
    const t = prescribe(state, it.exId, it.slot, w.id);
    const e = ex(it.exId);
    const rest = e.measure === 'reps_weight' ? p.restStrength : p.restOther;
    let work = e.measure === 'time' ? t.sec : e.measure === 'distance' ? t.km * 360 : (t.reps || 8) * 4;
    if (e.measure === 'distance' && t.sets > 1) work += 90;
    sec += t.sets * (work + rest) + 60;
  }
  return Math.max(10, Math.round(sec / 300) * 5);
}

// ---------- תוכנית שבועית ----------
export function weekWorkouts(state, ws) {
  const end = addDays(ws, 6);
  return state.workouts.filter(w => w.date >= ws && w.date <= end && w.status !== 'deleted').sort((a, b) => a.date.localeCompare(b.date));
}
export const doneThisWeek = (state, ws) => weekWorkouts(state, ws).filter(w => w.status === 'done').length;

export function ensureWeek(state, date = today()) {
  const ws = weekStartOf(date);
  if (state.weeks[ws]) return false;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    if (d >= date && state.profile.trainDays.includes(i)) days.push(d);
  }
  // הצטרפת באמצע שבוע? משלימים ימים פנויים עד 3
  for (let i = 0; i < 7 && days.length < 3; i++) {
    const d = addDays(ws, i);
    if (d >= date && !days.includes(d)) days.push(d);
  }
  days.sort();
  const ids = [];
  for (const d of days.slice(0, 3)) {
    if (state.workouts.some(w => w.date === d && w.status !== 'skipped')) continue;
    const w = generateWorkout(state, d);
    state.workouts.push(w); ids.push(w.id);
  }
  state.weeks[ws] = { start: ws, workoutIds: ids, createdAt: Date.now() };
  return true;
}

export function regenerateWeek(state, date = today()) {
  const ws = weekStartOf(date);
  const keep = state.workouts.filter(w => !(w.date >= date && w.date <= addDays(ws, 6) && w.status === 'planned'));
  const removed = state.workouts.filter(w => !keep.includes(w)).map(w => w.date);
  state.workouts = keep;
  for (const d of removed.sort()) state.workouts.push(generateWorkout(state, d));
}

function busy(state, d) {
  return state.workouts.some(w => w.date === d && (w.status === 'planned' || w.status === 'done' || w.status === 'active') && w.location !== 'climb');
}

// אימון שהוחמץ עובר ליום הפנוי הבא באותו שבוע. אם אין, מסומן כ"דולג"
export function rescheduleMissed(state, date = today()) {
  const notes = [];
  const ws = weekStartOf(date);
  for (const w of state.workouts.filter(w => w.status === 'planned' && w.date < date).sort((a, b) => a.date.localeCompare(b.date))) {
    if (w.date < ws) { w.status = 'skipped'; continue; }
    let target = null;
    for (let d = date; d <= addDays(ws, 6); d = addDays(d, 1)) if (!busy(state, d)) { target = d; break; }
    if (!target) { w.status = 'skipped'; notes.push(`האימון מיום ${DAY_NAMES[dow(w.date)]} דולג כי אין יום פנוי השבוע`); continue; }
    const from = w.date;
    const wasGym = w.location === 'gym';
    w.date = target;
    w.rescheduledFrom = from;
    if (wasGym !== isGymDay(state.profile, target)) {
      const fresh = generateWorkout(state, target);
      Object.assign(w, { location: fresh.location, focus: fresh.focus, title: fresh.title, items: fresh.items, surpriseUsed: false });
    }
    notes.push(`האימון מיום ${DAY_NAMES[dow(from)]} הועבר ליום ${DAY_NAMES[dow(target)]}`);
  }
  return notes;
}

export function moveWorkout(state, w, target) {
  const wasGym = w.location === 'gym';
  w.date = target;
  if (wasGym !== isGymDay(state.profile, target)) {
    const fresh = generateWorkout(state, target);
    Object.assign(w, { location: fresh.location, focus: fresh.focus, title: fresh.title, items: fresh.items, surpriseUsed: false });
  }
}
// דילוג על אימון: הוא לא נמחק אלא עובר ליום הפנוי הבא באותו שבוע (כמו אימון שהוחמץ),
// כדי שעדיין תהיה הזדמנות להגיע ל-3 אימונים בשבוע. אם אין יום פנוי, הוא מסומן "דולג".
// אימון נוסף (שלא היה בתוכנית) פשוט מסומן "דולג".
export function skipWorkout(state, w, date = today()) {
  if (!w.extra) {
    const ws = weekStartOf(date);
    for (let d = addDays(date, 1); d <= addDays(ws, 6); d = addDays(d, 1)) {
      if (busy(state, d)) continue;
      const from = w.date;
      moveWorkout(state, w, d);
      w.rescheduledFrom = from;
      return { movedTo: d };
    }
  }
  w.status = 'skipped';
  return { movedTo: null };
}

export function freeDaysThisWeek(state, date = today()) {
  const ws = weekStartOf(date);
  const out = [];
  for (let d = date; d <= addDays(ws, 6); d = addDays(d, 1)) if (!busy(state, d)) out.push(d);
  return out;
}

// כמה שבועות ברצף עמדת ביעד של 3 אימונים
export function weekStreak(state, date = today(), goal = 3) {
  let ws = weekStartOf(date);
  let n = doneThisWeek(state, ws) >= goal ? 1 : 0;
  ws = addDays(ws, -7);
  while (doneThisWeek(state, ws) >= goal) { n++; ws = addDays(ws, -7); }
  return n;
}
