// בדיקות למנוע האימונים. הרצה: node tests/engine.test.mjs
import * as E from '../js/engine.js';
import { emptyState } from '../js/storage.js';
import { addDays, weekStartOf, dow } from '../js/util.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

function newState(wrist = 'sensitive', goals = ['mass', 'run', 'oap', 'fl', 'climb']) {
  const s = emptyState();
  s.profile = { name: 'T', goals, level: 2, pullups: 6, trainDays: [0, 2, 5], homeDays: [5, 6], hour: '18:00', wrist, restStrength: 90, restOther: 60, progress: E.initialProgress(6, 2) };
  return s;
}
const sunday = '2026-11-29';
const s = newState();
E.ensureWeek(s, sunday);
const wk = E.weekWorkouts(s, sunday);
ok(wk.length === 3, '3 אימונים בשבוע');
ok(wk.map(w => dow(w.date)).join() === '0,2,5', 'בימים שנבחרו');
ok(wk[2].location === 'home' && wk[0].location === 'gym', 'שישי בבית, ראשון בחדר כושר');
for (const w of wk) {
  ok(w.items.every(i => E.wristAllowed(i.exId, 'sensitive')), `בלי עומס גבוה על השורש: ${w.title}`);
  ok(new Set(w.items.map(i => i.exId)).size === w.items.length, 'בלי כפילויות');
  if (w.location === 'home') ok(w.items.every(i => ['any', 'outside'].includes(E.ex(i.exId).location)), 'בבית רק תרגילים בלי ציוד');
  console.log('   ', w.date, w.title, E.estimateMinutes(s, w) + 'min', w.items.map(i => E.ex(i.exId).he).join(' | '));
}
ok(wk[0].focus !== wk[1].focus, 'גיוון: שני אימוני חדר כושר שונים');

// דלקת: אין עומס בינוני
const f = newState('flare'); E.ensureWeek(f, sunday);
ok(E.weekWorkouts(f, sunday).every(w => w.items.every(i => E.ex(i.exId).wrist === 'low')), 'דלקת: רק עומס נמוך');

// הפתעה
const w0 = wk[0]; const before = w0.items.map(i => i.exId).join();
const r = E.surpriseSwap(s, w0);
ok(r && before !== w0.items.map(i => i.exId).join(), 'הפתעה מחליפה תרגיל');
ok(E.surpriseSwap(s, w0) === null, 'הפתעה אחת בלבד');

// אימון שהוחמץ עובר ליום הבא
const notes = E.rescheduleMissed(s, addDays(sunday, 1));
ok(w0.date === addDays(sunday, 1) && notes.length === 1, 'אימון מיום ראשון עבר לשני: ' + notes[0]);

// דילוג: עובר ליום הפנוי הבא, ואם אין יום פנוי מסומן כדולג
{
  const k = newState(); E.ensureWeek(k, sunday);
  const [a, b, c] = E.weekWorkouts(k, sunday); // ראשון, שלישי, שישי
  const r1 = E.skipWorkout(k, a, sunday);
  ok(r1.movedTo === addDays(sunday, 1) && a.status === 'planned' && a.rescheduledFrom === sunday, 'דילוג מראשון → שני');
  // ממלאים את כל הימים הפנויים ואז מדלגים בשבת: אין לאן להעביר
  const r2 = E.skipWorkout(k, c, addDays(sunday, 6));
  ok(r2.movedTo === null && c.status === 'skipped', 'דילוג בשבת → דולג');
  const x = E.generateWorkout(k, addDays(sunday, 3), { extra: true }); k.workouts.push(x);
  ok(E.skipWorkout(k, x, addDays(sunday, 3)).movedTo === null && x.status === 'skipped', 'אימון נוסף פשוט מדולג');
  ok(E.weekWorkouts(k, sunday).filter(w => w.status === 'planned').length === 2, 'הדילוג לא מוחק אימונים מתוכננים');
}

// התקדמות
const t = { sets: 3, reps: 10, weight: 40 };
const mk = (reps, w, eff) => Array.from({ length: 3 }, () => ({ actual: { reps, weight: w }, effort: eff }));
ok(E.progressTarget(2, t, mk(10, 40, 'easy'), 'easy').reps === 12, 'קל → +2 חזרות');
const t12 = E.progressTarget(2, { ...t, reps: 12 }, mk(12, 40, 'medium'), 'medium');
ok(t12.weight === 42.5 && t12.reps === 8, '12 חזרות → +2.5 ק"ג');
ok(E.progressTarget(2, t, mk(10, 40, 'hard'), 'hard').reps === 10, 'קשה → נשארים');
ok(E.progressTarget(2, t, mk(7, 40, 'hard'), 'hard').reps === 9, 'קשה ולא הושג → יורדים');
ok(E.progressTarget(56, { sets: 1, km: 3 }, [{ actual: { km: 3 }, effort: 'easy' }], 'easy').km === 3.3, 'ריצה +10%');

// שרשרת: עלייה שלב
const st = newState(); st.profile.progress = { oap: 3, fl: 2 }; // מתח
const cw = { items: [{ exId: 24, slot: 'chain', chain: 'oap' }], sets: Array.from({ length: 4 }, (_, i) => ({ exId: 24, target: { sets: 4, reps: 9 }, actual: { reps: 9 }, effort: 'easy' })) };
const msgs = E.applyChainProgress(st, cw);
ok(st.profile.progress.oap === 4 && msgs.length === 1, 'עלייה שלב: ' + msgs[0]);

// סימולציה של 8 שבועות: גיוון
const sim = newState(); let d = sunday; const seen = new Set();
for (let wkn = 0; wkn < 8; wkn++) {
  E.ensureWeek(sim, d);
  for (const w of E.weekWorkouts(sim, d)) {
    w.status = 'done'; w.finishedAt = w.date;
    w.sets = w.items.flatMap(it => { const tg = E.prescribe(sim, it.exId, it.slot, w.id); return Array.from({ length: tg.sets }, () => ({ exId: it.exId, target: tg, actual: { ...tg }, effort: 'medium' })); });
    w.items.forEach(i => seen.add(i.exId));
    E.applyChainProgress(sim, w);
  }
  d = addDays(d, 7);
}
ok(E.weekStreak(sim, addDays(d, -7)) === 8, 'רצף 8 שבועות');
console.log('    תרגילים שונים ב-8 שבועות:', seen.size, 'התקדמות:', JSON.stringify(sim.profile.progress));
ok(seen.size > 35, 'גיוון רחב לאורך זמן');
const sigs = sim.workouts.map(w => w.items.map(i => i.exId).join());
ok(new Set(sigs).size === sigs.length, 'אף אימון לא חוזר בדיוק');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
