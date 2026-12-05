import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import Icon from '../../components/ui/Icon';
import Modal from '../../components/ui/Modal';
import { Field, SelectField, TextField } from '../../components/ui/FormField';
import { ErrorBox } from '../../lib/ui';
import { FORMAT_UZ, WEEKDAYS, addDays, fmtHours, weekdayOf } from '../../lib/format';

// Jadvaldan reja soatini hisoblash (server ham xuddi shunday hisoblaydi va tekshiradi)
const countDays = (start, end, workDays, excluded) => {
  if (!start || !end || end < start) return 0;
  const ex = new Set(excluded);
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (workDays.includes(weekdayOf(d)) && !ex.has(d)) n += 1;
  return n;
};

const PlacementCreate = ({ onClose, onCreated, presetStudent }) => {
  const [studentQ, setStudentQ] = useState('');
  const [studentList, setStudentList] = useState([]);
  const [student, setStudent] = useState(presetStudent || null);
  const [companies, setCompanies] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [f, setF] = useState({ companyId: '', mentorId: '', startDate: '', endDate: '', dailyHours: '4', format: 'office', excluded: '', manual: false, plannedHours: '', plannedHoursReason: '' });
  const [workDays, setWorkDays] = useState([1, 2, 3, 4, 5]);
  const [goals, setGoals] = useState(['', '', '']);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => { api.get('/companies', { params: { limit: 100 } }).then((r) => setCompanies(r.data.data)).catch((e) => setError(errMsg(e))); }, []);
  useEffect(() => {
    if (!f.companyId) { setMentors([]); return; }
    api.get('/users', { params: { role: 'mentor', companyId: f.companyId, status: 'active', limit: 100 } }).then((r) => setMentors(r.data.data)).catch((e) => setError(errMsg(e)));
  }, [f.companyId]);
  // Faqat faol amaliyoti yo'q o'quvchilar; 1000+ o'quvchida ham qidiruv bilan ishlaydi
  useEffect(() => {
    if (presetStudent) return undefined;
    const t = setTimeout(() => {
      api.get('/students', { params: { free: 1, limit: 20, search: studentQ || undefined } }).then((r) => setStudentList(r.data.data)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [studentQ, presetStudent]);

  const excluded = f.excluded.split(/[\s,;]+/).filter(Boolean);
  const badExcluded = excluded.filter((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d));
  const days = countDays(f.startDate, f.endDate, workDays, excluded);
  const auto = days * (Number(f.dailyHours) || 0);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!student) return setError('O‘quvchini tanlang');
    if (!f.companyId || !f.mentorId) return setError('Kompaniya va mentorni tanlang');
    if (!f.startDate || !f.endDate) return setError('Boshlanish va tugash sanasini kiriting');
    if (badExcluded.length) return setError(`Istisno kun formati YYYY-MM-DD: ${badExcluded.join(', ')}`);
    const g = goals.map((x) => x.trim()).filter(Boolean);
    if (g.length < 3 || g.length > 5) return setError('3 tadan 5 tagacha tekshiriladigan natija kiriting');
    if (auto <= 0) return setError('Tanlangan jadval bo‘yicha reja soati 0 — ish kunlari yoki sanalarni tekshiring');
    const body = {
      studentId: student.id, companyId: f.companyId, mentorId: f.mentorId, startDate: f.startDate, endDate: f.endDate, workDays,
      dailyHours: Number(f.dailyHours), excludedDates: excluded, format: f.format, goals: g,
    };
    if (f.manual) {
      if (!f.plannedHours || !f.plannedHoursReason.trim()) return setError('Qo‘lda reja soati va sababi majburiy');
      body.plannedHours = Number(f.plannedHours);
      body.plannedHoursReason = f.plannedHoursReason;
    }
    setBusy(true);
    try {
      const r = await api.post('/placements', body);
      onCreated(r.data.data);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <Modal open wide title="Yangi amaliyot (joylashtirish)" description="O‘quvchi bir vaqtda faqat bitta faol amaliyotga ega bo‘la oladi." onClose={onClose} onSubmit={submit}
      footer={<><Button variant="outline" onClick={onClose}>Bekor qilish</Button><Button type="submit" variant="primary" loading={busy}>Yaratish</Button></>}>
      {student ? (
        <div className="note row-wrap" style={{ justifyContent: 'space-between' }}>
          <span><b>{student.fullName}</b> · {student.field}</span>
          {!presetStudent && <Button size="xs" variant="ghost" onClick={() => setStudent(null)}>O‘zgartirish</Button>}
        </div>
      ) : (
        <div className="stack">
          <TextField label="O‘quvchi (ism, email, telefon yoki guruh bo‘yicha qidiring)" required value={studentQ} onChange={setStudentQ} placeholder="Qidirish…" />
          <div className="search-list" role="listbox" aria-label="O‘quvchilar">
            {studentList.length === 0 ? <div className="u-muted" style={{ padding: 10 }}>Faol amaliyoti yo‘q o‘quvchi topilmadi</div> : studentList.map((s) => (
              <button type="button" key={s.id} onClick={() => setStudent(s)}>{s.fullName} <span className="u-muted u-small">· {s.field}{s.group ? ` · ${s.group}` : ''}</span></button>
            ))}
          </div>
        </div>
      )}
      <div className="modal__grid">
        <SelectField label="Kompaniya" required value={f.companyId} onChange={(v) => { set('companyId', v); set('mentorId', ''); }} placeholder="— tanlang —" options={companies.filter((c) => c.status === 'active').map((c) => ({ value: c.id, label: c.name }))} />
        <SelectField label="Mentor" required value={f.mentorId} onChange={(v) => set('mentorId', v)} placeholder={f.companyId ? (mentors.length ? '— tanlang —' : 'Bu kompaniyada faol mentor yo‘q') : 'Avval kompaniyani tanlang'} options={mentors.map((m) => ({ value: m.id, label: m.fullName || m.email }))} />
        <TextField label="Boshlanish sanasi" type="date" required value={f.startDate} onChange={(v) => set('startDate', v)} />
        <TextField label="Tugash sanasi" type="date" required value={f.endDate} onChange={(v) => set('endDate', v)} />
        <TextField label="Kuniga soat (0,5 qadam)" type="number" step="0.5" min="0.5" max="12" required value={f.dailyHours} onChange={(v) => set('dailyHours', v)} />
        <SelectField label="Format" value={f.format} onChange={(v) => set('format', v)} options={Object.entries(FORMAT_UZ).map(([value, label]) => ({ value, label }))} />
      </div>
      <Field label="Ish kunlari (dam olish kunlari belgilanmaydi)">
        <div className="weekday-pick">
          {WEEKDAYS.map(([n, l]) => (
            <label key={n} className={workDays.includes(n) ? 'is-on' : ''}>
              <input type="checkbox" checked={workDays.includes(n)} onChange={() => setWorkDays((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n].sort()))} />{l}
            </label>
          ))}
        </div>
      </Field>
      <TextField label="Istisno kunlar (bayram va h.k.) — YYYY-MM-DD, vergul bilan" value={f.excluded} onChange={(v) => set('excluded', v)} placeholder="2027-03-21, 2027-03-22" />
      <Field label="Tekshiriladigan natijalar (3–5 ta)" required>
        <div className="stack">
          {goals.map((g, i) => (
            <div key={i} className="row-wrap" style={{ flexWrap: 'nowrap' }}>
              <input className="input" value={g} onChange={(e) => setGoals((s) => s.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`${i + 1}-natija`} aria-label={`${i + 1}-natija`} />
              {goals.length > 3 && <Button size="xs" variant="ghost" aria-label="O‘chirish" onClick={() => setGoals((s) => s.filter((_, j) => j !== i))}><Icon name="x" size={14} /></Button>}
            </div>
          ))}
          {goals.length < 5 && <div><Button size="xs" variant="outline" icon="plus" onClick={() => setGoals((s) => [...s, ''])}>Natija qo‘shish</Button></div>}
        </div>
      </Field>
      <div className="note">
        Jadvaldan hisoblangan: <b>{days}</b> ish kuni × {fmtHours(f.dailyHours || 0)} soat = <b>{fmtHours(auto)} soat</b>
        <label className="check" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={f.manual} onChange={(e) => set('manual', e.target.checked)} /><span>Jami reja soatini qo‘lda o‘zgartirish (sabab majburiy)</span>
        </label>
        {f.manual && (
          <div className="modal__grid" style={{ marginTop: 8 }}>
            <TextField label="Jami reja soati" type="number" step="0.5" min="0.5" value={f.plannedHours} onChange={(v) => set('plannedHours', v)} />
            <TextField label="Sabab" value={f.plannedHoursReason} onChange={(v) => set('plannedHoursReason', v)} />
          </div>
        )}
      </div>
      <ErrorBox message={error} />
    </Modal>
  );
};

export default PlacementCreate;
