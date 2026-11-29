// יצירת קובץ יומן (.ics) שאפשר לפתוח ביומן של האייפון
import { ex } from './engine.js';
import { addDays } from './util.js';

const fold = line => {
  // שורות ארוכות נחתכות לפי התקן (75 בתים). חותכים לפי תווים כדי לא לשבור עברית
  const out = []; let cur = '';
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur); return out.join('\r\n');
};
const escText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

export function buildIcs(workouts, hour = '18:00', minutes = 60) {
  const [h, m] = hour.split(':').map(Number);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//fitness-coach//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const w of workouts) {
    const d = w.date.replace(/-/g, '');
    const startMin = h * 60 + m, endMin = startMin + minutes;
    const t = x => String(Math.floor(x / 60) % 24).padStart(2, '0') + String(x % 60).padStart(2, '0') + '00';
    const endDate = endMin >= 1440 ? addDays(w.date, 1).replace(/-/g, '') : d;
    const where = w.location === 'gym' ? 'חדר כושר' : 'בית';
    const desc = w.items.map(i => '• ' + ex(i.exId).he).join('\n');
    lines.push('BEGIN:VEVENT', `UID:${w.id}@fitness-coach`, `DTSTAMP:${stamp()}`,
      `DTSTART:${d}T${t(startMin)}`, `DTEND:${endDate}T${t(endMin)}`,
      fold(`SUMMARY:${escText('🏋️ אימון: ' + w.title)}`), fold(`LOCATION:${escText(where)}`),
      fold(`DESCRIPTION:${escText(desc)}`),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:זמן להתאמן!', 'TRIGGER:-PT30M', 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
