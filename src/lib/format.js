// Yagona yorliqlar va formatlash funksiyalari (TZ'dagi o'zbek lotin atamalari)

export const STATUS_UZ = {
  placed: 'Joylashtirildi',
  ongoing: 'Davom etmoqda',
  paused: 'Vaqtincha to‘xtatildi',
  terminated: 'Muddatidan oldin tugatildi',
  completed: 'Yakunlandi',
};
export const HIRING_UZ = {
  not_discussed: 'Muhokama qilinmagan',
  under_review: 'Ko‘rib chiqilmoqda',
  offered: 'Taklif berilgan',
  accepted: 'Taklif qabul qilingan',
  started: 'Ish boshlagan',
  not_offered: 'Taklif berilmagan',
  rejected: 'O‘quvchi rad etgan',
  canceled: 'Taklif bekor qilingan',
};
export const ATTENDANCE_UZ = {
  present: 'Keldi',
  absent_reasoned: 'Sababli kelmadi',
  absent_unreasoned: 'Sababsiz kelmadi',
  weekend: 'Dam olish kuni',
};
export const LOG_UZ = {
  draft: 'Qoralama',
  submitted: 'Yuborildi',
  approved: 'Tasdiqlandi',
  rejected: 'Qaytarildi',
  awaiting: 'Qayd kutilmoqda',
  inactive: '—',
};
export const LOG_PILL = { draft: 'neutral', submitted: 'progress', approved: 'resolved', rejected: 'terminated', awaiting: 'paused', inactive: 'neutral' };
export const FORMAT_UZ = { office: 'Ofisda', remote: 'Masofaviy', hybrid: 'Gibrid' };
export const ACTION_UZ = { open: 'Ochiq', in_progress: 'Jarayonda', resolved: 'Hal qilindi' };
export const ACTION_PILL = { open: 'open', in_progress: 'progress', resolved: 'resolved' };
export const HIRE_REC_UZ = { recommend: 'Ishga olish tavsiya etiladi', not_recommend: 'Tavsiya etilmaydi', undecided: 'Qaror qabul qilinmagan' };
export const CORR_UZ = { pending: 'Ko‘rib chiqilmoqda', approved: 'Tasdiqlandi', rejected: 'Rad etildi' };
export const CRITERIA = [
  ['discipline', 'Intizom'],
  ['workQuality', 'Ish sifati'],
  ['deadlineCompliance', 'Muddatga rioya'],
  ['learningIndependence', 'O‘rganish va mustaqillik'],
  ['teamwork', 'Jamoa bilan ishlash'],
];
export const SCORE_HINT = {
  1: 'Talabga javob bermaydi',
  2: 'Sezilarli yordam talab qiladi',
  3: 'Yordam bilan bajaradi',
  4: 'Kam yordam bilan bajaradi',
  5: 'Mustaqil va sifatli bajaradi',
};
export const WEEKDAYS = [
  [1, 'Du'], [2, 'Se'], [3, 'Ch'], [4, 'Pa'], [5, 'Ju'], [6, 'Sh'], [7, 'Ya'],
];
export const WEEKDAY_FULL = { 1: 'Dushanba', 2: 'Seshanba', 3: 'Chorshanba', 4: 'Payshanba', 5: 'Juma', 6: 'Shanba', 7: 'Yakshanba' };

// 2026-12-02 -> 02.12.2026
export const fmtDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};
// Server vaqti (UTC) -> Asia/Tashkent
export const fmtDateTime = (iso) => {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('uz-UZ', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(',', '');
};
// O'zbekcha o'nli vergul: 4 -> "4,0" (bahoda), 40 -> "40"
export const fmtNum = (n, digits = 1) => (n === null || n === undefined || n === '' ? '—' : Number(n).toFixed(digits).replace('.', ','));
export const fmtHours = (n) => (n === null || n === undefined ? '0' : String(Number(n)).replace('.', ','));
export const weekdayOf = (iso) => { const d = new Date(`${iso}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const mondayOf = (iso) => addDays(iso, 1 - weekdayOf(iso));
export const weekLabel = (monday) => `${fmtDate(monday)} – ${fmtDate(addDays(monday, 6))}`;
export const dayName = (iso) => WEEKDAY_FULL[weekdayOf(iso)];
export const isHttpUrl = (u) => /^https?:\/\//i.test(u || '');
