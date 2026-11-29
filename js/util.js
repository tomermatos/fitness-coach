// כלי עזר קטנים: תאריכים, מזהים, הגנה על טקסט.
export const pad = n => String(n).padStart(2, '0');
export const toStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export const today = () => toStr(new Date());
export function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return toStr(d); }
export const dow = s => parse(s).getDay();
export const weekStartOf = s => addDays(s, -dow(s)); // השבוע מתחיל ביום ראשון
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const DAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function fmtDate(s) { const d = parse(s); return `יום ${DAY_NAMES[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`; }
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const round1 = x => Math.round(x * 10) / 10;
