// שמירה מקומית על הטלפון (localStorage) + גיבוי ושחזור.
const KEY = 'fitcoach.v1';

export function emptyState() {
  return { version: 1, profile: null, workouts: [], weeks: {}, bodyWeight: [], active: null };
}

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.version === 1) return s;
  } catch (e) { /* קובץ פגום, מתחילים מחדש */ }
  return emptyState();
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function validateBackup(obj) {
  return obj && obj.version === 1 && Array.isArray(obj.workouts) && typeof obj.weeks === 'object';
}

// מבקשים מהדפדפן לא למחוק את הנתונים כשחסר מקום
export function requestPersist() {
  try { navigator.storage?.persist?.(); } catch (e) { /* לא נתמך */ }
}

// שיתוף קובץ (באייפון פותח את תפריט השיתוף) ואם לא נתמך, הורדה רגילה
export async function shareOrDownload(filename, mime, text) {
  const file = new File([text], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
