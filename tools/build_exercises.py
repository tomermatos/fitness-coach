"""ממיר את ספריית התרגילים (CSV) לקובץ JS שהאפליקציה טוענת.
הרצה: python3 tools/build_exercises.py"""
import csv, json, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
rows = list(csv.DictReader(open(root/'data/exercise_library.csv', encoding='utf-8-sig')))
DOMAIN = {'כוח בחדר כושר':'gym','קליסטניקס':'calisthenics','משקל גוף בבית':'home','ריצה':'run','תמיכה בטיפוס':'climb','תנועה וניידות':'mobility'}
LOC = {'חדר כושר':'gym','בית (גם בחדר כושר)':'any','בחוץ':'outside'}
WRIST = {'נמוך':'low','בינוני':'med','גבוה':'high'}
MEASURE = {'חזרות':'reps','חזרות + משקל':'reps_weight','זמן':'time','מרחק':'distance'}
LEVEL = {'מתחיל':1,'בינוני':2,'מתקדם':3,'מטרה':4}
CHAIN = {'':None,'מתח ביד אחת':'oap','פרונט לבר':'fl'}
out = []
for r in rows:
    alt = r['חלופה ידידותית לשורש'].strip()
    m = re.search(r'#(\d+)', alt)
    out.append({
        'id': int(r['#']), 'he': r['שם בעברית'], 'en': r['שם באנגלית'],
        'domainHe': r['תחום'], 'domain': DOMAIN[r['תחום']], 'location': LOC[r['מיקום']],
        'equipment': r['ציוד'], 'wrist': WRIST[r['עומס על שורש כף היד']],
        'altText': alt, 'altId': int(m.group(1)) if m else None,
        'measure': MEASURE[r['סוג מדידה']], 'level': LEVEL[r['רמה']],
        'chain': CHAIN[r['שרשרת התקדמות']], 'chainStep': int(r['שלב בשרשרת']) if r['שלב בשרשרת'] else None,
        'cue': r['דגש קצר'],
    })
js = '// נוצר אוטומטית מ-data/exercise_library.csv על ידי tools/build_exercises.py\n// לא לערוך ידנית: עורכים את ה-CSV ומריצים שוב את הסקריפט.\nexport const EXERCISES = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n'
(root/'data/exercises.js').write_text(js, encoding='utf-8')
print(len(out), 'exercises')
