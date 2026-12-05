// Kunlik qayd, hisobot, baholash va yakuniy baholash formalari (amaliyotchi, mentor va koordinator uchun umumiy)
import React from 'react';
import api from '../../api';
import { FormModal, toast } from '../../lib/ui';
import { ATTENDANCE_UZ, CRITERIA, SCORE_HINT, HIRE_REC_UZ, fmtDate, dayName } from '../../lib/format';

const attendanceOptions = Object.entries(ATTENDANCE_UZ).map(([value, label]) => ({ value, label }));
const clean = (v) => (v === '' || v === undefined ? null : v);

/* ---- Kunlik qayd: yaratish / tahrirlash / tuzatish so'rovi / koordinator mentor nomidan ---- */
export const LogFormModal = ({ placement, date, log, mode = 'create', asCoordinator = false, scheduled = true, onClose, onDone }) => {
  // mode: create | edit | correction
  const present = (v) => v.attendance === 'present';
  const fields = [
    { name: 'attendance', label: 'Davomat holati', type: 'select', required: true, options: attendanceOptions, placeholder: null, initial: log?.attendance || 'present' },
    { name: 'hours', label: 'Ishlagan soat (0,5 qadam, 0–24)', type: 'number', step: 0.5, min: 0, max: 24, showIf: present, required: true, initial: log ? String(log.hours) : String(placement.dailyHours) },
    { name: 'task', label: 'Bajarilgan vazifa', type: 'textarea', rows: 3, showIf: present, required: true, initial: log?.task || '' },
    { name: 'resultUrl', label: 'Natijaga havola (http/https, ixtiyoriy)', type: 'text', placeholder: 'https://…', initial: log?.resultUrl || '' },
    {
      name: 'comment', label: scheduled ? 'Izoh (sababli kelmaganda majburiy)' : 'Izoh — jadvaldan tashqari kun uchun MAJBURIY', type: 'textarea', rows: 2,
      required: !scheduled, initial: log?.comment || '',
    },
  ];
  if (mode === 'correction') fields.push({ name: 'reason', label: 'Tuzatish sababi (majburiy)', type: 'textarea', rows: 2, required: true });
  if (mode === 'create' && !asCoordinator) fields.push({ name: 'draft', label: 'Qoralama sifatida saqlash (mentorga yuborilmaydi)', type: 'checkbox' });
  if (asCoordinator) {
    fields.push({ name: 'onBehalfMentorName', label: 'Mentor F.I.Sh. (kimning og‘zaki ma’lumoti)', required: true });
    fields.push({ name: 'onBehalfReason', label: 'Sabab (nega koordinator kiritmoqda)', type: 'textarea', rows: 2, required: true });
  }

  const submit = async (v) => {
    const isPresent = v.attendance === 'present';
    const body = {
      hours: isPresent ? Number(v.hours) : 0,
      attendance: v.attendance,
      task: isPresent ? clean(v.task) : null,
      resultUrl: clean(v.resultUrl),
      comment: clean(v.comment),
    };
    if (mode === 'create') {
      Object.assign(body, { placementId: placement.id, date, submit: !v.draft });
      if (asCoordinator) Object.assign(body, { onBehalfMentorName: v.onBehalfMentorName, onBehalfReason: v.onBehalfReason });
      await api.post('/worklogs', body);
      toast(asCoordinator ? 'Qayd mentor nomidan kiritildi (koordinator kiritgan)' : v.draft ? 'Qoralama saqlandi' : 'Qayd mentorga yuborildi');
    } else if (mode === 'edit') {
      await api.put(`/worklogs/${log.id}`, { ...body, submit: !v.draft, version: log.version });
      toast('Qayd qayta yuborildi');
    } else {
      await api.post(`/worklogs/${log.id}/corrections`, { ...body, reason: v.reason, version: log.version });
      toast('Tuzatish so‘rovi mentorga yuborildi. Tasdiqlanguncha eski qiymat hisoblanadi.');
    }
    onDone();
  };

  const title = mode === 'correction' ? `Tuzatish so‘rovi — ${fmtDate(date)}` : mode === 'edit' ? `Qaydni tuzatish — ${fmtDate(date)}` : `Kunlik qayd — ${fmtDate(date)}`;
  return (
    <FormModal title={title} description={`${dayName(date)}${scheduled ? '' : ' · jadvaldan tashqari kun'}`} fields={fields} submitLabel={mode === 'correction' ? 'So‘rov yuborish' : mode === 'edit' ? 'Qayta yuborish' : 'Saqlash'} onSubmit={submit} onClose={onClose}>
      {mode === 'edit' && log?.rejectionComment && <div className="note note--danger"><b>Mentor izohi:</b> {log.rejectionComment}</div>}
      {mode === 'correction' && <div className="note">Tasdiqlangan qaydni to‘g‘ridan-to‘g‘ri o‘zgartirib bo‘lmaydi. Yangi versiyani mentor qayta tasdiqlaydi.</div>}
      {!scheduled && mode !== 'correction' && <div className="note note--warn">Bu kun jadvalda yo‘q. Izoh yozing; qayd mentor tasdig‘iga yuboriladi.</div>}
    </FormModal>
  );
};

/* ---- Haftalik hisobot (to'rt bo'lim) ---- */
export const ReportFormModal = ({ placementId, weekStartDate, report, onClose, onDone }) => {
  const fields = [
    { name: 'reportText', label: 'Hafta natijalari', type: 'textarea', rows: 3, required: true, initial: report?.reportText || '' },
    { name: 'skillsLearned', label: 'O‘rgangan ko‘nikmalar', type: 'textarea', rows: 2, required: true, initial: report?.skillsLearned || '' },
    { name: 'challenges', label: 'Qiyinchiliklar', type: 'textarea', rows: 2, required: true, initial: report?.challenges || '' },
    { name: 'nextWeekPlan', label: 'Keyingi hafta rejasi', type: 'textarea', rows: 2, required: true, initial: report?.nextWeekPlan || '' },
  ];
  const submit = async (v) => {
    if (report) await api.put(`/weekly-reports/${report.id}`, { ...v, version: report.version });
    else await api.post('/weekly-reports', { placementId, weekStartDate, ...v });
    toast(report ? 'Hisobot yangilandi' : 'Haftalik hisobot yuborildi');
    onDone();
  };
  return <FormModal title="Haftalik hisobot" description={`Hafta boshi: ${fmtDate(weekStartDate)}`} fields={fields} submitLabel={report ? 'Yangilash' : 'Yuborish'} onSubmit={submit} onClose={onClose} />;
};

const scoreOptions = [{ value: '', label: 'Baholanmadi' }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} — ${SCORE_HINT[n]}` }))];
const toScore = (v) => (v === '' || v === undefined ? null : Number(v));

/* ---- Haftalik baho: 5 mezon (1–5 yoki Baholanmadi) ---- */
export const GradeFormModal = ({ report, studentName, asCoordinator = false, onClose, onDone }) => {
  const fields = CRITERIA.map(([k, label]) => ({ name: k, label, type: 'select', options: scoreOptions, placeholder: null, initial: report[k] ? String(report[k]) : '' }));
  fields.push({ name: 'mentorRecommendation', label: 'Mentor tavsiyasi', type: 'textarea', rows: 2, initial: report.mentorRecommendation || '' });
  fields.push({ name: 'lowScoreReason', label: '1 yoki 2 ball bo‘lsa — sabab (majburiy)', type: 'textarea', rows: 2, initial: report.lowScoreReason || '' });
  if (asCoordinator) {
    fields.push({ name: 'onBehalfMentorName', label: 'Mentor F.I.Sh.', required: true });
    fields.push({ name: 'onBehalfReason', label: 'Sabab (nega koordinator kiritmoqda)', type: 'textarea', rows: 2, required: true });
  }
  const submit = async (v) => {
    const body = { version: report.version, mentorRecommendation: clean(v.mentorRecommendation), lowScoreReason: clean(v.lowScoreReason) };
    for (const [k] of CRITERIA) body[k] = toScore(v[k]);
    if (asCoordinator) Object.assign(body, { onBehalfMentorName: v.onBehalfMentorName, onBehalfReason: v.onBehalfReason });
    await api.put(`/weekly-reports/${report.id}/grade`, body);
    toast('Baho saqlandi');
    onDone();
  };
  return (
    <FormModal title={`Haftalik baho — ${studentName || ''}`} description={`Hafta boshi: ${fmtDate(report.weekStartDate)}. "Baholanmadi" mezon o‘rtachaga kirmaydi.`} fields={fields} submitLabel="Bahoni saqlash" wide onSubmit={submit} onClose={onClose}>
      <div className="note"><b>Hisobot:</b> {report.reportText}<br /><b>Ko‘nikmalar:</b> {report.skillsLearned}<br /><b>Qiyinchiliklar:</b> {report.challenges}<br /><b>Keyingi reja:</b> {report.nextWeekPlan}</div>
    </FormModal>
  );
};

/* ---- Yakuniy baholash (mentor; koordinator esa mentor nomidan) ---- */
export const FinalFormModal = ({ placement, asCoordinator = false, onClose, onDone }) => {
  const fa = placement.finalAssessment;
  const fields = CRITERIA.map(([k, label]) => ({ name: k, label, type: 'select', options: scoreOptions, placeholder: null, initial: fa?.scores?.[k] ? String(fa.scores[k]) : '' }));
  fields.push({ name: 'skillsSummary', label: 'Ko‘nikmalar xulosasi', type: 'textarea', rows: 3, required: true, initial: fa?.skillsSummary || '' });
  fields.push({
    name: 'hireRecommendation', label: 'Ishga olish tavsiyasi', type: 'select', required: true, placeholder: '— tanlang —',
    options: Object.entries(HIRE_REC_UZ).map(([value, label]) => ({ value, label })), initial: fa?.hireRecommendation || '',
  });
  if (asCoordinator) {
    fields.push({ name: 'onBehalfMentorName', label: 'Mentor F.I.Sh.', required: true });
    fields.push({ name: 'onBehalfReason', label: 'Sabab', type: 'textarea', rows: 2, required: true });
  }
  const submit = async (v) => {
    const body = { skillsSummary: v.skillsSummary, hireRecommendation: v.hireRecommendation };
    for (const [k] of CRITERIA) body[k] = toScore(v[k]);
    if (asCoordinator) Object.assign(body, { onBehalfMentorName: v.onBehalfMentorName, onBehalfReason: v.onBehalfReason });
    await api.put(`/placements/${placement.id}/final-assessment`, body);
    toast('Yakuniy baholash saqlandi');
    onDone();
  };
  return (
    <FormModal title="Yakuniy baholash" description="Besh mezon bo‘yicha alohida baho, ko‘nikmalar xulosasi va ishga olish tavsiyasi. Tavsiya ishga kirish natijasi hisoblanmaydi." fields={fields} submitLabel="Saqlash" wide onSubmit={submit} onClose={onClose} />
  );
};
