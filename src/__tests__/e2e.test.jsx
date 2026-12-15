// UI <-> HAQIQIY backend integratsion testi (jsdom). Brauzersiz, lekin real HTTP so'rovlari bilan.
// Talab: backend ishlab turishi va E2E_COORD_EMAIL / E2E_COORD_PASSWORD bilan koordinator mavjudligi.
//   VITE_API_URL=http://localhost:3300/api E2E_COORD_EMAIL=... E2E_COORD_PASSWORD=... npx vitest run
import React from 'react';
import { render, screen, waitFor, within, cleanup, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import App from '../App';

const API = import.meta.env.VITE_API_URL;
const COORD = { email: process.env.E2E_COORD_EMAIL, password: process.env.E2E_COORD_PASSWORD };
const PASS = 'Parol12345';
const uniq = () => Math.random().toString(36).slice(2, 8);

const http = async (method, path, body, token) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, j: await r.json().catch(() => null) };
};
const tokenOf = (link) => new URL(link).searchParams.get('token');
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = (iso) => { const d = new Date(`${iso}T00:00:00Z`).getUTCDay() || 7; return addDays(iso, 1 - d); };

let fx;
beforeAll(async () => {
  const login = (await http('POST', '/users/login', COORD)).j;
  const ct = login.token;
  const today = (await http('GET', '/users/me', null, ct)).j.data.today;
  const company = (await http('POST', '/companies', { name: `E2E ${uniq()}`, field: 'IT', address: 'Toshkent', contact: '+998901112233' }, ct)).j.data;
  const mEmail = `m_${uniq()}@e2e.uz`;
  const mi = await http('POST', '/users/invite', { role: 'mentor', companyId: company.id, fullName: 'Mentor Sinov', email: mEmail }, ct);
  await http('POST', '/users/register', { token: tokenOf(mi.j.data.inviteLink), password: PASS });
  const mentorTok = (await http('POST', '/users/login', { email: mEmail, password: PASS })).j.token;
  const mentorId = (await http('GET', '/users/me', null, mentorTok)).j.data.id;
  const sEmail = `s_${uniq()}@e2e.uz`;
  const stu = (await http('POST', '/students', { fullName: `Talaba E2E ${uniq()}`, email: sEmail, phone: '+998901234567', field: 'Backend' }, ct)).j.data;
  const ii = await http('POST', '/users/invite', { role: 'intern', studentId: stu.id }, ct);
  await http('POST', '/users/register', { token: tokenOf(ii.j.data.inviteLink), password: PASS });
  const start = addDays(mondayOf(today), -21);
  const pl = await http('POST', '/placements', { studentId: stu.id, companyId: company.id, mentorId, startDate: start, endDate: addDays(start, 55), dailyHours: 4, goals: ['Birinchi natija', 'Ikkinchi natija', 'Uchinchi natija'] }, ct);
  await http('PUT', `/placements/${pl.j.data.id}/status`, { status: 'ongoing', version: pl.j.data.version }, ct);
  fx = { ct, today, company, mEmail, sEmail, stu, placementId: pl.j.data.id, start };
});

const loginUI = async (user, email, password) => {
  localStorage.clear();
  window.location.hash = '';
  render(<App />);
  await user.type(await screen.findByLabelText(/Email/i), email);
  await user.type(screen.getByPlaceholderText('••••••••'), password);
  await user.click(screen.getByRole('button', { name: /^Kirish$/ }));
};
const lastDialog = async () => within(await screen.findByRole('dialog'));

afterEach(() => cleanup());

describe('Interfeys + backend (haqiqiy so‘rovlar)', () => {
  test('Q4: amaliyotchi qayd yuboradi -> mentor qaytaradi -> amaliyotchi tuzatadi -> mentor tasdiqlaydi -> soat hisoblanadi', async () => {
    const user = userEvent.setup();

    // 1) Amaliyotchi: bosh ekranda "qayd kutilmoqda" kunlari ko'rinadi, birinchisini kiritadi
    await loginUI(user, fx.sEmail, PASS);
    expect(await screen.findByText(/Qayd kutilayotgan kunlar/i)).toBeInTheDocument();
    expect(screen.getByText(/sababsiz kelmadi” degani emas/i)).toBeInTheDocument();
    const awaitingBtn = within(screen.getByText(/Qayd kutilayotgan kunlar/i).closest('.card')).getAllByRole('button')[0];
    await user.click(awaitingBtn);
    let dlg = await lastDialog();
    await user.type(dlg.getByLabelText(/Bajarilgan vazifa/i), 'REST API yozdim');
    await user.type(dlg.getByLabelText(/Natijaga havola/i), 'https://github.com/test/repo');
    await user.click(dlg.getByRole('button', { name: /Saqlash/i }));
    await waitFor(() => expect(screen.getByText(/Qayd mentorga yuborildi/i)).toBeInTheDocument());

    // 2) Mentor: bosh ekranda tasdiq kutilayotgan qayd, izoh bilan qaytaradi
    cleanup();
    await loginUI(user, fx.mEmail, PASS);
    expect(await screen.findByText(/Tasdiq kutilayotgan qaydlar/i, { selector: 'b' })).toBeInTheDocument();
    expect(await screen.findByText('REST API yozdim')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Qaytarish$/ }));
    dlg = await lastDialog();
    await user.click(dlg.getByRole('button', { name: /^Qaytarish$/ })); // izohsiz — rad etilishi kerak
    expect(await dlg.findByText(/maydonini to‘ldiring/i)).toBeInTheDocument();
    await user.type(dlg.getByLabelText(/Izoh/i), 'Natija havolasini aniqroq yozing');
    await user.click(dlg.getByRole('button', { name: /^Qaytarish$/ }));
    await waitFor(() => expect(screen.getByText(/Qayd qaytarildi/i)).toBeInTheDocument());

    // 3) Amaliyotchi: mentor izohini ko'radi, tuzatib qayta yuboradi
    cleanup();
    await loginUI(user, fx.sEmail, PASS);
    expect(await screen.findByText('Natija havolasini aniqroq yozing')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tuzatish va yuborish/i }));
    dlg = await lastDialog();
    expect(dlg.getByText(/Mentor izohi/i)).toBeInTheDocument();
    const task = dlg.getByLabelText(/Bajarilgan vazifa/i);
    await user.clear(task);
    await user.type(task, 'REST API va testlar');
    await user.click(dlg.getByRole('button', { name: /Qayta yuborish/i }));
    await waitFor(() => expect(screen.getByText(/Qayd qayta yuborildi/i)).toBeInTheDocument());

    // 4) Mentor tasdiqlaydi
    cleanup();
    await loginUI(user, fx.mEmail, PASS);
    expect(await screen.findByText('REST API va testlar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Tasdiqlash$/ }));
    await waitFor(() => expect(screen.getByText(/Qayd tasdiqlandi/i)).toBeInTheDocument());

    // 5) Backendda soat hisoblandi (4 soat tasdiqlangan)
    const p = (await http('GET', `/placements/${fx.placementId}`, null, fx.ct)).j.data;
    expect(p.progress.approvedHours).toBe(4);
  });

  test('Q5: amaliyotchi 4 bo‘limli hisobot yuboradi; mentor 5, 4, 3 beradi, 2 mezon "Baholanmadi" => o‘rtacha 4,0', async () => {
    const user = userEvent.setup();
    await loginUI(user, fx.sEmail, PASS);
    await user.click(await screen.findByRole('button', { name: /Haftalik hisobotlar/ }));
    const sendBtns = await screen.findAllByRole('button', { name: /Hisobot yuborish/ });
    await user.click(sendBtns[sendBtns.length - 1]); // eng eski hafta
    let dlg = await lastDialog();
    await user.click(dlg.getByRole('button', { name: /^Yuborish$/ })); // bo'sh — to'liq to'ldirish talab qilinadi
    expect(await dlg.findByText(/maydonini to‘ldiring/i)).toBeInTheDocument();
    await user.type(dlg.getByLabelText(/Hafta natijalari/i), 'API tayyorlandi');
    await user.type(dlg.getByLabelText(/O‘rgangan ko‘nikmalar/i), 'Express va Sequelize');
    await user.type(dlg.getByLabelText(/Qiyinchiliklar/i), 'Migratsiyalar');
    await user.type(dlg.getByLabelText(/Keyingi hafta rejasi/i), 'Testlar yozish');
    await user.click(dlg.getByRole('button', { name: /^Yuborish$/ }));
    await waitFor(() => expect(screen.getByText(/Haftalik hisobot yuborildi/i)).toBeInTheDocument());

    cleanup();
    await loginUI(user, fx.mEmail, PASS);
    await user.click(await screen.findByRole('button', { name: /^Baholash$/ }));
    dlg = await lastDialog();
    await user.selectOptions(dlg.getByLabelText('Intizom'), '5');
    await user.selectOptions(dlg.getByLabelText('Ish sifati'), '4');
    await user.selectOptions(dlg.getByLabelText('Muddatga rioya'), '3');
    await user.click(dlg.getByRole('button', { name: /Bahoni saqlash/i }));
    await waitFor(() => expect(screen.getByText(/Baho saqlandi/i)).toBeInTheDocument());
    const reps = (await http('GET', `/weekly-reports?placementId=${fx.placementId}`, null, fx.ct)).j.data;
    expect(reps[0].averageScore).toBe(4);
    expect(reps[0].evaluatedCount).toBe(3);

    cleanup();
    await loginUI(user, fx.sEmail, PASS);
    expect(await screen.findByText(/o‘rtacha 4,0/i)).toBeInTheDocument(); // amaliyotchi bahosini o'zbekcha o'nli vergul bilan ko'radi
  });

  test('Tasdiqlangan qayd: amaliyotchi tuzatish so‘rovi ochadi, mentor tasdiqlaydi, soatlar qayta hisoblanadi', async () => {
    const user = userEvent.setup();
    await loginUI(user, fx.sEmail, PASS);
    await user.click(await screen.findByRole('button', { name: /Kunlik qaydlar/ }));
    await user.click(await screen.findByRole('button', { name: /Tuzatish so‘rovi/i }));
    let dlg = await lastDialog();
    const hours = dlg.getByLabelText(/Ishlagan soat/i);
    await user.clear(hours);
    await user.type(hours, '3');
    await user.type(dlg.getByLabelText(/Tuzatish sababi/i), 'Soat noto‘g‘ri kiritilgan edi');
    await user.click(dlg.getByRole('button', { name: /So‘rov yuborish/i }));
    await waitFor(() => expect(screen.getByText(/Tuzatish so‘rovi mentorga yuborildi/i)).toBeInTheDocument());
    expect((await http('GET', `/placements/${fx.placementId}`, null, fx.ct)).j.data.progress.approvedHours).toBe(4); // tasdiqlanguncha eski

    cleanup();
    await loginUI(user, fx.mEmail, PASS);
    expect(await screen.findByText(/Soat noto‘g‘ri kiritilgan edi/i)).toBeInTheDocument();
    const section = screen.getByText(/Tuzatish so‘rovlari \(tasdiqlangan qayd uchun\)/i).closest('.card');
    await user.click(within(section).getByRole('button', { name: /^Tasdiqlash$/ }));
    await waitFor(() => expect(screen.getByText(/Yangi versiya tasdiqlandi/i)).toBeInTheDocument());
    expect((await http('GET', `/placements/${fx.placementId}`, null, fx.ct)).j.data.progress.approvedHours).toBe(3);
  });

  test('Koordinator paneli: 6 ta asosiy raqam, jadval ustunlari (ishga olish), filtrlar, CSV tugmasi', async () => {
    const user = userEvent.setup();
    await loginUI(user, COORD.email, COORD.password);
    for (const label of ['Noyob o‘quvchilar', 'Faol joylashtirishlar', 'Yakunlangan amaliyotlar', 'Faol hamkor kompaniyalar', 'Taklif olganlar', 'Ish boshlaganlar']) {
      expect(await screen.findByText(label)).toBeInTheDocument();
    }
    expect(await screen.findByRole('columnheader', { name: /Ishga olish/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Oxirgi baho/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Mentor')).toBeInTheDocument();
    expect(screen.getByLabelText('Yo‘nalish')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CSV eksport/i })).toBeInTheDocument();
    // qidiruv: yaratilgan o'quvchi topiladi
    await user.type(screen.getByLabelText('Qidirish'), fx.stu.fullName);
    await user.click(screen.getByRole('button', { name: /^Qidirish$/ }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Kartochka$/ })).toHaveLength(1)); // filtr natijasi: aynan bitta qator
    expect(screen.getByText(fx.stu.fullName)).toBeInTheDocument();
    // kartochkaga o'tish
    await user.click(screen.getByRole('button', { name: /^Kartochka$/ }));
    expect(await screen.findByRole('tab', { name: /Kunlik qaydlar/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Yakunlash/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mentorni almashtirish/i })).toBeInTheDocument();
    expect(screen.getByText(/Ishga olish natijasi/i)).toBeInTheDocument();
  });

  test('Koordinator kartochkasi: to‘xtatish -> davom ettirish (yangi tugash sanasi) va ishga olish natijasi oynalari', async () => {
    const user = userEvent.setup();
    await loginUI(user, COORD.email, COORD.password);
    await screen.findByText('Noyob o‘quvchilar');
    window.location.hash = `#/placement/${fx.placementId}`;
    await user.click(await screen.findByRole('button', { name: /^To‘xtatish$/ }));
    let dlg = await lastDialog();
    await user.click(dlg.getByRole('button', { name: /^Tasdiqlash$/ })); // sababsiz — rad etiladi
    expect(await dlg.findByText(/maydonini to‘ldiring/i)).toBeInTheDocument();
    await user.type(dlg.getByLabelText(/To‘xtatish sababi/i), 'Kasallik');
    await user.click(dlg.getByRole('button', { name: /^Tasdiqlash$/ }));
    expect(await screen.findByRole('button', { name: /^Davom ettirish$/ })).toBeInTheDocument();
    expect((await http('GET', `/placements/${fx.placementId}`, null, fx.ct)).j.data.pausePeriods).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /^Davom ettirish$/ }));
    dlg = await lastDialog();
    expect(dlg.getByLabelText(/Yangi tugash sanasi/i).value).toMatch(/^\d{4}-\d{2}-\d{2}$/); // joriy tugash sanasi oldindan to'ldirilgan
    await user.click(dlg.getByRole('button', { name: /^Tasdiqlash$/ }));
    expect(await screen.findByRole('button', { name: /^To‘xtatish$/ })).toBeInTheDocument();
    const after = (await http('GET', `/placements/${fx.placementId}`, null, fx.ct)).j.data;
    expect(after.status).toBe('ongoing');
    expect(after.pausePeriods).toHaveLength(0); // o'sha kuni to'xtatib davom ettirilgan: istisno kun qolmaydi (kunlararo to'xtatish backend testida tekshirilgan)

    await user.click(screen.getByRole('button', { name: /^O‘zgartirish$/ })); // Ishga olish natijasi
    dlg = await lastDialog();
    await user.selectOptions(dlg.getByLabelText(/^Holat/), 'offered');
    await user.type(await dlg.findByLabelText('Lavozim'), 'Junior Backend');
    fireEvent.change(dlg.getByLabelText('Taklif sanasi'), { target: { value: fx.today } });
    await user.click(dlg.getByRole('button', { name: /^Saqlash$/ }));
    await waitFor(() => expect(screen.getByText(/Ishga olish natijasi yangilandi/i)).toBeInTheDocument());
    const hp = (await http('GET', `/placements/${fx.placementId}`, null, fx.ct)).j.data;
    expect(hp.hiringStatus).toBe('offered');
    const stats = (await http('GET', '/dashboard/stats', null, fx.ct)).j.data;
    expect(stats.startedWork).toBe(0); // taklif "ish boshlagan"ni oshirmaydi
  });

  test('Taklif havolasi: brauzerda koordinator ochiq tursa ham, ro‘yxatdan o‘tgach eski sessiya o‘chadi va yangi akkaunt o‘z roli bilan kiradi', async () => {
    const user = userEvent.setup();
    const email = `yangi_${uniq()}@e2e.uz`;
    const stu = (await http('POST', '/students', { fullName: `Taklif ${uniq()}`, email, phone: '+998901234567', field: 'QA' }, fx.ct)).j.data;
    const inv = await http('POST', '/users/invite', { role: 'intern', studentId: stu.id }, fx.ct);
    const token = tokenOf(inv.j.data.inviteLink);

    // brauzerda koordinator sessiyasi ochiq
    localStorage.clear();
    localStorage.setItem('token', fx.ct);
    window.history.pushState({}, '', `/register?token=${token}`);
    render(<App />);
    expect(await screen.findByText(/Bu brauzerda boshqa akkaunt ochiq/i)).toBeInTheDocument();
    await user.type(screen.getAllByPlaceholderText('••••••••')[0], PASS);
    await user.type(screen.getAllByPlaceholderText('••••••••')[1], PASS);
    await user.click(screen.getByRole('button', { name: /Akkaunt yaratish/i }));
    expect(await screen.findByText(/Akkaunt yaratildi/i)).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBeNull(); // koordinator sessiyasi o'chirildi

    // kirish sahifasi -> o'quvchi sifatida kiradi (koordinator emas)
    cleanup();
    window.history.pushState({}, '', '/');
    await loginUI(user, email, PASS);
    expect(await screen.findByText(/Bugun|Sizga hali amaliyot biriktirilmagan/i)).toBeInTheDocument();
    expect(screen.queryByText(/Boshqaruv paneli/i)).toBeNull();
    expect(screen.getAllByText('Amaliyotchi').length).toBeGreaterThan(0); // menyu sarlavhasi: rol serverdan keladi
  });

  test('Taklif sahifasi qaysi email uchun akkaunt ochilayotganini ko‘rsatadi; kirish sahifasi shu emailni oldindan to‘ldiradi (brauzer xotirasiga yozmasdan)', async () => {
    const email = `ko_rsat_${uniq()}@e2e.uz`;
    const stu = (await http('POST', '/students', { fullName: `Prefill ${uniq()}`, email, phone: '+998901234567', field: 'QA' }, fx.ct)).j.data;
    const inv = await http('POST', '/users/invite', { role: 'intern', studentId: stu.id }, fx.ct);
    localStorage.clear();
    window.history.pushState({}, '', `/register?token=${tokenOf(inv.j.data.inviteLink)}`);
    render(<App />);
    expect(await screen.findByText(email)).toBeInTheDocument();

    cleanup();
    window.history.pushState({}, '', `/?email=${encodeURIComponent(email)}`);
    render(<App />);
    expect((await screen.findByLabelText(/Email/i)).value).toBe(email);
    expect(window.location.search).toBe(''); // email manzil satrida qolmaydi
    expect(localStorage.getItem('token')).toBeNull();
    window.history.pushState({}, '', '/');
  });

  test('Rol xavfsizligi: amaliyotchi koordinator sahifalarini ko‘rmaydi; ro‘yxatdan o‘tish tokensiz mavjud emas', async () => {
    const user = userEvent.setup();
    await loginUI(user, fx.sEmail, PASS);
    expect(await screen.findByText(/Bugun —/i)).toBeInTheDocument();
    expect(screen.queryByText(/Audit jurnali/i)).toBeNull();
    expect(screen.queryByText(/Boshqaruv paneli/i)).toBeNull();
    expect(screen.queryByText(/Ro‘yxatdan o‘tish/i)).toBeNull(); // ochiq ro'yxatdan o'tish yo'q
  });

  test('Noto‘g‘ri parol: aniq xabar, token saqlanmaydi', async () => {
    const user = userEvent.setup();
    await loginUI(user, fx.sEmail, 'NotogriParol1');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBeNull();
  });
});
