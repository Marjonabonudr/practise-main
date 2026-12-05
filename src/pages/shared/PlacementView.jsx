import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { Empty, ErrorBox, FormModal, Kv, Loading, Pager, Pill, Progress, Tabs, toast } from '../../lib/ui';
import ProblemsPanel from './Problems';
import { FinalFormModal, GradeFormModal, LogFormModal, ReportFormModal } from './forms';
import {
  ATTENDANCE_UZ, CRITERIA, FORMAT_UZ, HIRE_REC_UZ, HIRING_UZ, LOG_PILL, LOG_UZ, STATUS_UZ, WEEKDAYS, WEEKDAY_FULL,
  addDays, dayName, fmtDate, fmtDateTime, fmtHours, fmtNum, isHttpUrl, mondayOf, weekLabel,
} from '../../lib/format';

const ScoreChip = ({ v }) => (v === null || v === undefined ? <span className="u-muted">—</span> : <span className={`score-chip ${v <= 2 ? 'score-chip--low' : ''}`}>{v}</span>);

// Rolga qarab amallar: coordinator (hammasi, mentor nomidan kiritish), mentor (tasdiqlash/baholash/yakuniy baho), intern (qayd/hisobot)
const PlacementView = ({ id, role, me, tabs: allowedTabs, initialTab = 'overview', onBack }) => {
  const [p, setP] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logMeta, setLogMeta] = useState(null);
  const [logPage, setLogPage] = useState(1);
  const [corrections, setCorrections] = useState([]);
  const [settings, setSettings] = useState(null);
  const [reports, setReports] = useState([]);
  const [tab, setTab] = useState(initialTab);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [showAllDays, setShowAllDays] = useState(false);
  const coord = role === 'coordinator', mentor = role === 'mentor', intern = role === 'intern';

  const loadPlacement = async () => {
    const r = await api.get(`/placements/${id}`);
    setP(r.data.data);
    return r.data.data;
  };
  const loadAll = async () => {
    setError('');
    try {
      const pl = await loadPlacement();
      const [tr, lg, co, rp, se] = await Promise.all([
        api.get(`/placements/${id}/tracking`, { params: { from: pl.startDate } }),
        api.get('/worklogs', { params: { placementId: id, limit: 50, page: logPage } }),
        api.get('/worklogs/corrections', { params: { placementId: id, status: 'pending' } }),
        api.get('/weekly-reports', { params: { placementId: id, limit: 100 } }),
        api.get('/settings'),
      ]);
      setSettings(se.data.data);
      setTracking(tr.data.data);
      setLogs(lg.data.data);
      setLogMeta(lg.data.meta);
      setCorrections(co.data.data);
      setReports(rp.data.data);
    } catch (e) {
      setError(errMsg(e));
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadAll(); }, [id, logPage]);

  const done = () => { setModal(null); loadAll(); };
  const open = (m) => setModal(m);
  const guard = async (fn, ok) => { try { await fn(); if (ok) toast(ok); setModal(null); loadAll(); } catch (e) { toast(errMsg(e), 'error'); } };

  if (error && !p) return <ErrorBox message={error} onRetry={loadAll} />;
  if (!p || !tracking) return <Loading />;

  const st = p.student;
  const mentorName = p.mentor?.fullName || p.mentor?.email || '—';
  const active = ['ongoing', 'paused'].includes(p.status);
  const dayInfo = Object.fromEntries(tracking.days.map((d) => [d.date, d]));
  const corrByLog = Object.fromEntries(corrections.map((c) => [c.workLogId, c]));
  const pendingLogs = logs.filter((l) => l.status === 'submitted').length;

  /* ---------------- Koordinator amallari ---------------- */
  const behalf = (extra = []) => [
    { name: 'onBehalfMentorName', label: 'Mentor F.I.Sh. (mentorning og‘zaki ma’lumoti)', required: true },
    { name: 'onBehalfReason', label: 'Sabab', type: 'textarea', rows: 2, required: true },
    ...extra,
  ];
  const statusAction = (to) => {
    const base = { version: p.version };
    if (to === 'ongoing' && p.status === 'placed') return guard(() => api.put(`/placements/${p.id}/status`, { status: 'ongoing', ...base }), 'Amaliyot boshlandi');
    setModal({ kind: 'status', to });
  };
  const submitStatus = async (v, to) => {
    const body = { status: to, version: p.version };
    if (v.reason) body.reason = v.reason;
    if (v.conclusion) body.conclusion = v.conclusion;
    if (v.newEndDate) body.newEndDate = v.newEndDate;
    if (v.plannedHours) body.plannedHours = Number(v.plannedHours);
    if (v.pauseFrom) body.pauseFrom = v.pauseFrom;
    await api.put(`/placements/${p.id}/status`, body);
    toast('Holat yangilandi');
    done();
  };
  const statusFields = (to) => {
    if (to === 'paused') return [{ name: 'reason', label: 'To‘xtatish sababi', type: 'textarea', required: true }, { name: 'pauseFrom', label: 'To‘xtatilgan sana (bo‘sh = bugun)', type: 'date', hint: 'Shu sanadan boshlab davomat va hisobot eslatmalari hisoblanmaydi' }];
    if (to === 'terminated') return [{ name: 'reason', label: 'Muddatidan oldin tugatish sababi', type: 'textarea', required: true }];
    if (to === 'completed') {
      const short = p.progress.approvedHours < p.progress.plannedHours;
      return [
        { name: 'conclusion', label: 'Yakuniy xulosa (kompaniya xulosasi)', type: 'textarea', required: true },
        { name: 'reason', label: short ? `Reja soati bajarilmagan (${fmtHours(p.progress.approvedHours)}/${fmtHours(p.progress.plannedHours)}): yopish sababi` : 'Izoh (ixtiyoriy)', type: 'textarea', rows: 2, required: short },
      ];
    }
    if (to === 'ongoing' && p.status === 'paused') return [
      { name: 'newEndDate', label: 'Yangi tugash sanasi', type: 'date', required: true, initial: p.endDate },
      { name: 'plannedHours', label: 'Qolgan soatlar kelishilgan bo‘lsa — yangi jami reja soati (ixtiyoriy)', type: 'number', step: 0.5, min: 0.5 },
      { name: 'reason', label: 'Sabab (reja soati o‘zgarsa majburiy)', type: 'textarea', rows: 2 },
    ];
    if (to === 'ongoing') return [{ name: 'reason', label: 'Qayta ochish sababi', type: 'textarea', required: true }];
    return [];
  };
  const STATUS_BTN = {
    placed: [['ongoing', 'Boshlash', 'primary'], ['terminated', 'Muddatidan oldin tugatish', 'outline']],
    ongoing: [['paused', 'To‘xtatish', 'outline'], ['completed', 'Yakunlash', 'primary'], ['terminated', 'Muddatidan oldin tugatish', 'outline']],
    paused: [['ongoing', 'Davom ettirish', 'primary'], ['terminated', 'Muddatidan oldin tugatish', 'outline']],
    completed: [['ongoing', 'Qayta ochish', 'outline']],
    terminated: [['ongoing', 'Qayta ochish', 'outline']],
  };

  const openMentorChange = async () => {
    try {
      const r = await api.get('/users', { params: { role: 'mentor', companyId: p.companyId, status: 'active', limit: 100 } });
      const list = r.data.data.filter((m) => m.id !== p.mentorId);
      if (!list.length) return toast('Bu kompaniyada boshqa faol mentor yo‘q. Avval kompaniya kartochkasidan mentor taklif qiling.', 'warn');
      setModal({ kind: 'mentor', list });
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  /* ---------------- Tablar ---------------- */
  const tabList = [
    ['overview', 'Reja va progress'],
    ['logs', 'Kunlik qaydlar', pendingLogs + corrections.length],
    ['reports', 'Haftalik hisobotlar'],
    ['problems', 'Muammolar'],
  ].filter(([k]) => !allowedTabs || allowedTabs.includes(k));
  const current = tabList.some(([k]) => k === tab) ? tab : tabList[0][0];

  const Overview = (
    <div className="stack">
      <div className="card">
        <div className="kv-grid">
          <Kv label="Amaliyotchi">{st.fullName}<br /><span className="u-muted u-small">{st.field}{st.group ? ` · ${st.group}` : ''}</span></Kv>
          <Kv label="Kompaniya">{p.company?.name}</Kv>
          <Kv label="Mentor">{mentorName}{p.mentor?.phone ? <><br /><span className="u-muted u-small">{p.mentor.phone}</span></> : null}</Kv>
          <Kv label="Muddat">{fmtDate(p.startDate)} — {fmtDate(p.endDate)}</Kv>
          <Kv label="Format">{FORMAT_UZ[p.format]}</Kv>
          <Kv label="Ish kunlari">{(p.workDays || []).map((d) => WEEKDAYS.find((w) => w[0] === d)?.[1]).join(', ')} · kuniga {fmtHours(p.dailyHours)} soat</Kv>
          <Kv label="Istisno kunlar">{p.excludedDates?.length ? p.excludedDates.map(fmtDate).join(', ') : 'yo‘q'}</Kv>
          <Kv label="Kalendar davomiyligi">{p.calendar.elapsedDays} kun · {p.calendar.overdueDays > 0 ? `muddati ${p.calendar.overdueDays} kun o‘tgan` : `tugashiga ${p.calendar.daysToEnd} kun`}</Kv>
        </div>
        <div className="sep" />
        <div className="kv-grid">
          <Kv label="Reja soat">{fmtHours(p.progress.plannedHours)}{p.plannedHoursReason ? <><br /><span className="u-muted u-small">Qo‘lda: {p.plannedHoursReason}</span></> : null}</Kv>
          <Kv label="Tasdiqlangan soat">{fmtHours(p.progress.approvedHours)}</Kv>
          <Kv label="Qolgan soat">{fmtHours(p.progress.remainingHours)}</Kv>
          <Kv label="Bajarilish"><Progress percent={p.progress.completionPercent} />{p.progress.overHours > 0 ? <span className="u-small u-muted">Ortiqcha: {fmtHours(p.progress.overHours)} soat</span> : null}</Kv>
        </div>
        <p className="u-muted u-small" style={{ marginTop: 10 }}>Faqat mentor tasdiqlagan soatlar hisoblanadi; kalendar kunlar soatlarga qo‘shilmaydi.</p>
      </div>
      <div className="card">
        <b>Tekshiriladigan natijalar</b>
        <ol className="goal-list">{(p.goals || []).map((g, i) => <li key={i}>{g}</li>)}</ol>
        {p.statusReason && <div className="note" style={{ marginTop: 10 }}><b>Holat sababi:</b> {p.statusReason}</div>}
        {p.companyConclusion && <div className="note note--ok" style={{ marginTop: 10 }}><b>Yakuniy xulosa:</b> {p.companyConclusion}</div>}
        {p.exemptWeeks?.length > 0 && <div className="note" style={{ marginTop: 10 }}><b>Hisobot talab qilinmaydigan haftalar:</b> {p.exemptWeeks.map(fmtDate).join(', ')}</div>}
        {p.pausePeriods?.length > 0 && <div className="note" style={{ marginTop: 10 }}><b>To‘xtatilgan davrlar:</b> {p.pausePeriods.map((x) => `${fmtDate(x.from)} — ${x.to ? fmtDate(x.to) : 'hozirgacha'}`).join('; ')}</div>}
      </div>
      <div className="card">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <b>Yakuniy baholash</b>
          {(mentor || coord) && active && <Button size="sm" variant="outline" onClick={() => open({ kind: 'final' })}>{p.finalAssessment ? 'Yangilash' : 'Kiritish'}{coord ? ' (mentor nomidan)' : ''}</Button>}
        </div>
        {p.finalAssessment ? (
          <div className="stack" style={{ marginTop: 10 }}>
            <div className="row-wrap">{CRITERIA.map(([k, l]) => <span key={k} className="u-small">{l}: <ScoreChip v={p.finalAssessment.scores?.[k]} /></span>)}</div>
            <div><b>Ko‘nikmalar:</b> {p.finalAssessment.skillsSummary}</div>
            <div><b>Ishga olish tavsiyasi:</b> {HIRE_REC_UZ[p.finalAssessment.hireRecommendation]} <span className="u-muted u-small">(tavsiya — ishga kirish natijasi emas)</span></div>
            {p.finalAssessment.enteredByCoordinator && <div className="note note--warn">Koordinator kiritgan — mentor: {p.finalAssessment.onBehalfMentorName}; sabab: {p.finalAssessment.onBehalfReason}</div>}
          </div>
        ) : <p className="u-muted">Yakuniy baholash hali kiritilmagan.</p>}
      </div>
      {(coord || intern) && (
        <div className="card">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <b>Ishga olish natijasi</b>
            {coord && <Button size="sm" variant="outline" onClick={() => open({ kind: 'hiring' })}>O‘zgartirish</Button>}
          </div>
          <div className="kv-grid" style={{ marginTop: 10 }}>
            <Kv label="Holat"><Pill tone="neutral">{HIRING_UZ[p.hiringStatus]}</Pill></Kv>
            <Kv label="Lavozim">{p.hiringPosition}</Kv>
            <Kv label="Kompaniya">{p.hiringCompany}</Kv>
            <Kv label="Taklif sanasi">{p.offerDate ? fmtDate(p.offerDate) : null}</Kv>
            <Kv label="Qabul sanasi">{p.acceptDate ? fmtDate(p.acceptDate) : null}</Kv>
            <Kv label="Ish boshlagan sana">{p.workStartDate ? fmtDate(p.workStartDate) : null}</Kv>
            {coord && p.hiringNote && <Kv label="Izoh">{p.hiringNote}</Kv>}
          </div>
          {coord && p.hiringStatus === 'started' && <p className="u-muted u-small">Koordinator tasdiqlagan: {fmtDateTime(p.hiringConfirmedAt)}</p>}
        </div>
      )}
    </div>
  );

  /* ---- Kunlik qaydlar: qayd bor kunlar + "qayd kutilmoqda" kunlar ---- */
  const awaiting = page1Awaiting(tracking, logPage);
  const rows = [
    ...logs.map((l) => ({ date: l.date, log: l })),
    ...awaiting.map((d) => ({ date: d.date, log: null })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  const visibleRows = showAllDays ? rows : rows.slice(0, 40);

  const renderLogRow = ({ date, log }) => {
    const info = dayInfo[date];
    const scheduled = info ? info.scheduled : false;
    const corr = log ? corrByLog[log.id] : null;
    const state = log ? log.status : 'awaiting';
    return (
      <div className={`logrow ${!log ? 'logrow--awaiting' : ''}`} data-date={date}>
        <div className="logrow__date"><b>{fmtDate(date)}</b><span className="u-muted u-small">{dayName(date)}</span></div>
        <div className="logrow__body">
          <div className="row-wrap">
            <Pill tone={LOG_PILL[state]}>{LOG_UZ[state]}</Pill>
            {!scheduled && log && <Pill tone="outline" dot={false}>Jadvaldan tashqari</Pill>}
            {log?.createdByCoordinator && <Pill tone="paused" dot={false}>Koordinator kiritgan</Pill>}
            {log && log.decisionOnBehalf && !log.createdByCoordinator && <Pill tone="paused" dot={false}>Koordinator {log.status === 'approved' ? 'tasdiqladi' : 'qaytardi'}</Pill>}
            {corr && <Pill tone="progress" dot={false}>Tuzatish so‘rovi ochiq</Pill>}
            {log && <span>{ATTENDANCE_UZ[log.attendance]} · {fmtHours(log.hours)} soat</span>}
          </div>
          {!log && <span className="u-muted u-small">Hisobot yo‘qligi “sababsiz kelmadi” degani emas — qayd kutilmoqda.</span>}
          {log?.task && <div>{log.task}</div>}
          {log?.resultUrl && (isHttpUrl(log.resultUrl) ? <a href={log.resultUrl} target="_blank" rel="noopener noreferrer nofollow" className="link">Natijaga havola</a> : <span>{log.resultUrl}</span>)}
          {log?.comment && <span className="u-muted u-small">Izoh: {log.comment}</span>}
          {log?.status === 'rejected' && log.rejectionComment && <div className="note note--danger"><b>Mentor izohi:</b> {log.rejectionComment}</div>}
          {log?.decisionOnBehalf && <span className="u-muted u-small">Mentor: {log.onBehalfMentorName}; sabab: {log.onBehalfReason}</span>}
          {corr && (
            <div className="note">
              <b>Tuzatish so‘rovi:</b> {corr.reason}<br />
              Eski: {ATTENDANCE_UZ[corr.previous.attendance]}, {fmtHours(corr.previous.hours)} soat → Yangi: {ATTENDANCE_UZ[corr.proposed.attendance]}, {fmtHours(corr.proposed.hours)} soat{corr.proposed.task ? ` — ${corr.proposed.task}` : ''}
            </div>
          )}
        </div>
        <div className="logrow__actions">
          {intern && p.status === 'ongoing' && !log && <Button size="xs" variant="primary" onClick={() => open({ kind: 'log', date, scheduled })}>Qayd kiritish</Button>}
          {intern && log && ['draft', 'rejected'].includes(log.status) && <Button size="xs" variant="primary" onClick={() => open({ kind: 'log', date, log, mode: 'edit', scheduled })}>Tuzatish va yuborish</Button>}
          {intern && log?.status === 'approved' && !corr && p.status === 'ongoing' && <Button size="xs" variant="outline" onClick={() => open({ kind: 'log', date, log, mode: 'correction', scheduled })}>Tuzatish so‘rovi</Button>}
          {(mentor || coord) && log?.status === 'submitted' && (
            <>
              <Button size="xs" variant="primary" onClick={() => (coord ? open({ kind: 'decide', log, action: 'approve' }) : guard(() => api.put(`/worklogs/${log.id}/approve`, { version: log.version }), 'Qayd tasdiqlandi'))}>Tasdiqlash</Button>
              <Button size="xs" variant="outline" onClick={() => open({ kind: 'decide', log, action: 'reject' })}>Qaytarish</Button>
            </>
          )}
          {(mentor || coord) && corr && (
            <>
              <Button size="xs" variant="primary" onClick={() => (coord ? open({ kind: 'corr', corr, action: 'approve' }) : guard(() => api.put(`/worklogs/corrections/${corr.id}/approve`, { version: corr.version }), 'Yangi versiya tasdiqlandi'))}>Yangi versiyani tasdiqlash</Button>
              <Button size="xs" variant="outline" onClick={() => open({ kind: 'corr', corr, action: 'reject' })}>Rad etish</Button>
            </>
          )}
          {coord && !log && p.status === 'ongoing' && <Button size="xs" variant="outline" onClick={() => open({ kind: 'log', date, scheduled, coordinator: true })}>Mentor nomidan kiritish</Button>}
        </div>
      </div>
    );
  };

  const Logs = (
    <div className="stack">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <span className="u-muted u-small">Mentor tasdiqlagan soatlar hisoblanadi. Qaytarilgan qayd izoh bilan tuzatilib qayta yuboriladi.</span>
        {(intern || coord) && p.status === 'ongoing' && <Button size="sm" variant="outline" icon="plus" onClick={() => open({ kind: 'pickDate', coordinator: coord })}>Boshqa kun uchun qayd</Button>}
      </div>
      {visibleRows.length === 0 ? <Empty icon="calendar" title="Qaydlar yo‘q" text="Amaliyot boshlangach rejalashtirilgan kunlar shu yerda ko‘rinadi." /> : (
        <div className="card" style={{ padding: 0 }}>{visibleRows.map((r) => <React.Fragment key={r.date}>{renderLogRow(r)}</React.Fragment>)}</div>
      )}
      {!showAllDays && rows.length > 40 && <Button variant="outline" onClick={() => setShowAllDays(true)}>Barchasini ko‘rsatish ({rows.length})</Button>}
      <Pager meta={logMeta} onPage={setLogPage} />
    </div>
  );

  /* ---- Haftalik hisobotlar ---- */
  const byWeek = Object.fromEntries(reports.map((r) => [r.weekStartDate, r]));
  const Reports = (
    <div className="stack">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <span className="u-muted u-small">Hisobot muddati: {settings ? `${WEEKDAY_FULL[settings.reportDeadlineDay].toLowerCase()} ${String(settings.reportDeadlineHour).padStart(2, '0')}:${String(settings.reportDeadlineMinute || 0).padStart(2, '0')}` : '—'} (Toshkent vaqti). Mentor bahosi keyingi dushanba 12:00 gacha.</span>
        {coord && <Button size="sm" variant="outline" onClick={() => open({ kind: 'exempt' })}>Istisno haftalar (bayram/ta’til)</Button>}
      </div>
      {tracking.weeks.length === 0 ? <Empty icon="calendar" title="Haftalar hali yo‘q" /> : (
        <div className="card" style={{ padding: 0 }}>
          {tracking.weeks.map((w) => {
            const r = byWeek[w.weekStartDate];
            return (
              <div key={w.weekStartDate} className="logrow">
                <div className="logrow__date"><b>{weekLabel(w.weekStartDate)}</b><span className="u-muted u-small">Muddat: {fmtDateTime(w.reportDeadline)}</span></div>
                <div className="logrow__body">
                  <div className="row-wrap">
                    {w.exempt ? <Pill tone="neutral">Hisobot talab qilinmaydi</Pill>
                      : r ? <Pill tone="resolved">{w.isLate ? 'Kech yuborilgan' : 'Yuborilgan'}</Pill>
                        : w.overdue ? <Pill tone="terminated">Muddati o‘tgan</Pill> : <Pill tone="paused">Yuborilmagan</Pill>}
                    {r && (r.gradedAt ? <Pill tone="completed">Baholandi: {fmtNum(r.averageScore)}{r.evaluatedCount ? ` (${r.evaluatedCount} mezon)` : ''}</Pill> : <Pill tone="open">{w.gradeOverdue ? 'Baho kechikmoqda' : 'Baho kutilmoqda'}</Pill>)}
                  </div>
                  {r && <div><b>Natijalar:</b> {r.reportText}<br /><span className="u-muted u-small">Ko‘nikmalar: {r.skillsLearned} · Qiyinchiliklar: {r.challenges} · Reja: {r.nextWeekPlan}</span></div>}
                  {r?.gradedAt && (
                    <div className="stack" style={{ gap: 4 }}>
                      <div className="row-wrap">{CRITERIA.map(([k, l]) => <span key={k} className="u-small">{l}: <ScoreChip v={r[k]} /></span>)}</div>
                      {r.mentorRecommendation && <div className="note"><b>Mentor tavsiyasi:</b> {r.mentorRecommendation}</div>}
                      {r.lowScoreReason && <div className="note note--warn"><b>Past ball sababi:</b> {r.lowScoreReason}</div>}
                      {r.gradedOnBehalfMentor && <span className="u-muted u-small">Koordinator kiritgan — mentor: {r.gradedOnBehalfMentor}; sabab: {r.gradedOnBehalfReason}</span>}
                    </div>
                  )}
                </div>
                <div className="logrow__actions">
                  {intern && p.status === 'ongoing' && !w.exempt && !r && <Button size="xs" variant="primary" onClick={() => open({ kind: 'report', week: w.weekStartDate })}>Hisobot yuborish</Button>}
                  {intern && r && !r.gradedAt && p.status === 'ongoing' && <Button size="xs" variant="outline" onClick={() => open({ kind: 'report', week: w.weekStartDate, report: r })}>Tuzatish</Button>}
                  {(mentor || coord) && r && <Button size="xs" variant={r.gradedAt ? 'outline' : 'primary'} onClick={() => open({ kind: 'grade', report: r })}>{r.gradedAt ? 'Bahoni o‘zgartirish' : 'Baholash'}{coord ? ' (mentor nomidan)' : ''}</Button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  /* ---------------- Modallar ---------------- */
  const m = modal;
  const Modals = m && (
    <>
      {m.kind === 'log' && <LogFormModal placement={p} date={m.date} log={m.log} mode={m.mode || 'create'} asCoordinator={!!m.coordinator} scheduled={m.scheduled} onClose={() => setModal(null)} onDone={done} />}
      {m.kind === 'pickDate' && (
        <FormModal title="Qaysi sana uchun qayd?" description="Jadvalda yo‘q kunlar uchun izoh majburiy va mentor tasdig‘i kerak." fields={[{ name: 'date', label: 'Sana', type: 'date', required: true }]} submitLabel="Davom etish"
          onSubmit={async (v) => {
            if (v.date > tracking.today) throw new Error('Kelajak sanaga qayd kiritib bo‘lmaydi');
            if (v.date < p.startDate || v.date > p.endDate) throw new Error('Sana amaliyot muddati ichida bo‘lishi kerak');
            if (logs.some((l) => l.date === v.date)) throw new Error('Bu sanada qayd allaqachon mavjud — ro‘yxatdan tuzating');
            setModal({ kind: 'log', date: v.date, scheduled: !!dayInfo[v.date]?.scheduled, coordinator: m.coordinator });
          }}
          onClose={() => setModal(null)} />
      )}
      {m.kind === 'decide' && (
        <FormModal
          title={m.action === 'approve' ? 'Qaydni tasdiqlash (mentor nomidan)' : 'Qaydni qaytarish'}
          description={`${fmtDate(m.log.date)} · ${ATTENDANCE_UZ[m.log.attendance]} · ${fmtHours(m.log.hours)} soat`}
          fields={[...(m.action === 'reject' ? [{ name: 'comment', label: 'Qaytarish izohi (majburiy)', type: 'textarea', required: true }] : []), ...(coord ? behalf() : [])]}
          submitLabel={m.action === 'approve' ? 'Tasdiqlash' : 'Qaytarish'}
          onSubmit={async (v) => {
            const body = { version: m.log.version, ...(m.action === 'reject' ? { comment: v.comment } : {}), ...(coord ? { onBehalfMentorName: v.onBehalfMentorName, onBehalfReason: v.onBehalfReason } : {}) };
            await api.put(`/worklogs/${m.log.id}/${m.action}`, body);
            toast(m.action === 'approve' ? 'Qayd tasdiqlandi' : 'Qayd qaytarildi');
            done();
          }}
          onClose={() => setModal(null)} />
      )}
      {m.kind === 'corr' && (
        <FormModal
          title={m.action === 'approve' ? 'Yangi versiyani tasdiqlash' : 'Tuzatish so‘rovini rad etish'}
          description={m.corr.reason}
          fields={[...(m.action === 'reject' ? [{ name: 'comment', label: 'Rad etish izohi (majburiy)', type: 'textarea', required: true }] : []), ...(coord ? behalf() : [])]}
          submitLabel={m.action === 'approve' ? 'Tasdiqlash' : 'Rad etish'}
          onSubmit={async (v) => {
            const body = { version: m.corr.version, ...(m.action === 'reject' ? { comment: v.comment } : {}), ...(coord ? { onBehalfMentorName: v.onBehalfMentorName, onBehalfReason: v.onBehalfReason } : {}) };
            await api.put(`/worklogs/corrections/${m.corr.id}/${m.action}`, body);
            toast(m.action === 'approve' ? 'Yangi versiya tasdiqlandi, soatlar qayta hisoblandi' : 'So‘rov rad etildi');
            done();
          }}
          onClose={() => setModal(null)} />
      )}
      {m.kind === 'report' && <ReportFormModal placementId={p.id} weekStartDate={m.week} report={m.report} onClose={() => setModal(null)} onDone={done} />}
      {m.kind === 'grade' && <GradeFormModal report={m.report} studentName={st.fullName} asCoordinator={coord} onClose={() => setModal(null)} onDone={done} />}
      {m.kind === 'final' && <FinalFormModal placement={p} asCoordinator={coord} onClose={() => setModal(null)} onDone={done} />}
      {m.kind === 'status' && (
        <FormModal title={`${STATUS_BTN[p.status].find((b) => b[0] === m.to)?.[1] || 'Holatni o‘zgartirish'}`} description={`Hozirgi holat: ${STATUS_UZ[p.status]}`} fields={statusFields(m.to)} danger={m.to === 'terminated'} submitLabel="Tasdiqlash" onSubmit={(v) => submitStatus(v, m.to)} onClose={() => setModal(null)}>
          {m.to === 'completed' && <div className="note">Yakunlashdan oldin mentor yakuniy baholashni kiritgan bo‘lishi, tasdiq kutilayotgan qaydlar va tuzatish so‘rovlari ko‘rib chiqilgan bo‘lishi kerak.</div>}
        </FormModal>
      )}
      {m.kind === 'mentor' && (
        <FormModal title="Mentorni almashtirish" description="Eski mentorning kirishi yopiladi, uning oldingi yozuvlari muallifi saqlanadi. Yangi mentor faqat shu amaliyot tarixini ko‘radi."
          fields={[{ name: 'mentorId', label: 'Yangi mentor', type: 'select', required: true, options: m.list.map((x) => ({ value: x.id, label: x.fullName || x.email })) }, { name: 'reason', label: 'Sabab', type: 'textarea', rows: 2, required: true }]}
          onSubmit={async (v) => { await api.put(`/placements/${p.id}/mentor`, { mentorId: v.mentorId, reason: v.reason, version: p.version }); toast('Mentor almashtirildi'); done(); }}
          onClose={() => setModal(null)} />
      )}
      {m.kind === 'hiring' && <HiringModal p={p} onClose={() => setModal(null)} onDone={done} />}
      {m.kind === 'exempt' && <ExemptModal p={p} onClose={() => setModal(null)} onDone={done} />}
    </>
  );

  return (
    <div className="stack">
      {onBack && <div><Button variant="ghost" size="sm" icon="arrow-left" onClick={onBack}>Orqaga</Button></div>}
      <div className="card">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ margin: 0 }}>{intern ? `${p.company?.name}` : st.fullName}</h2>
            <span className="u-muted">{intern ? `Mentor: ${mentorName}` : `${p.company?.name} · mentor: ${mentorName}`} · {fmtDate(p.startDate)} — {fmtDate(p.endDate)}</span>
          </div>
          <div className="row-wrap">
            <Pill tone={p.status}>{STATUS_UZ[p.status]}</Pill>
            {coord && p.hiringStatus !== 'not_discussed' && <Pill tone="neutral">{HIRING_UZ[p.hiringStatus]}</Pill>}
          </div>
        </div>
        {coord && (
          <div className="row-wrap" style={{ marginTop: 12 }}>
            {(STATUS_BTN[p.status] || []).map(([to, label, variant]) => <Button key={to + label} size="sm" variant={variant} onClick={() => statusAction(to)}>{label}</Button>)}
            {['placed', 'ongoing', 'paused'].includes(p.status) && <Button size="sm" variant="outline" onClick={openMentorChange}>Mentorni almashtirish</Button>}
          </div>
        )}
      </div>
      <Tabs tabs={tabList} active={current} onChange={setTab} />
      {current === 'overview' && Overview}
      {current === 'logs' && Logs}
      {current === 'reports' && Reports}
      {current === 'problems' && <ProblemsPanel placement={p} role={role} me={me} />}
      {Modals}
    </div>
  );
};

// Faqat 1-sahifada "qayd kutilmoqda" kunlar ko'rsatiladi (eng yangi qaydlar bilan birga)
function page1Awaiting(tracking, logPage) {
  return logPage === 1 ? tracking.days.filter((d) => d.state === 'awaiting') : [];
}

/* ---- Ishga olish natijasi (koordinator) ---- */
const HiringModal = ({ p, onClose, onDone }) => {
  const fields = [
    { name: 'hiringStatus', label: 'Holat', type: 'select', required: true, placeholder: null, options: Object.entries(HIRING_UZ).map(([value, label]) => ({ value, label })), initial: p.hiringStatus },
    { name: 'hiringPosition', label: 'Lavozim', initial: p.hiringPosition || '', showIf: (v) => ['offered', 'accepted', 'started'].includes(v.hiringStatus) },
    { name: 'hiringCompany', label: 'Kompaniya', initial: p.hiringCompany || '', showIf: (v) => ['offered', 'accepted', 'started'].includes(v.hiringStatus) },
    { name: 'offerDate', label: 'Taklif sanasi', type: 'date', initial: p.offerDate || '', showIf: (v) => ['offered', 'accepted', 'started'].includes(v.hiringStatus), required: false },
    { name: 'acceptDate', label: 'Qabul qilingan sana', type: 'date', initial: p.acceptDate || '', showIf: (v) => ['accepted', 'started'].includes(v.hiringStatus) },
    { name: 'workStartDate', label: 'Ish boshlagan haqiqiy sana (tasdiqlovchi — siz)', type: 'date', initial: p.workStartDate || '', showIf: (v) => v.hiringStatus === 'started' },
    { name: 'hiringNote', label: 'Izoh', type: 'textarea', rows: 2, initial: p.hiringNote || '' },
    { name: 'reason', label: 'Orqaga o‘zgartirsangiz — sabab (majburiy)', type: 'textarea', rows: 2 },
  ];
  const submit = async (v) => {
    const body = { hiringStatus: v.hiringStatus, version: p.version };
    for (const k of ['hiringPosition', 'hiringCompany', 'offerDate', 'acceptDate', 'workStartDate', 'hiringNote', 'reason']) if (v[k]) body[k] = v[k];
    await api.put(`/placements/${p.id}/hiring`, body);
    toast('Ishga olish natijasi yangilandi');
    onDone();
  };
  return (
    <FormModal title="Ishga olish natijasi" description="“Ish boshlagan” faqat haqiqiy sana va tasdiq bilan statistikaga kiradi. Mentorning “olib qolamiz” fikri ishga kirish hisoblanmaydi." fields={fields} wide onSubmit={submit} onClose={onClose} />
  );
};

/* ---- Hisobot talab qilinmaydigan haftalar ---- */
const ExemptModal = ({ p, onClose, onDone }) => {
  const [sel, setSel] = useState(new Set(p.exemptWeeks || []));
  const weeks = [];
  for (let m = mondayOf(p.startDate); m <= p.endDate; m = addDays(m, 7)) weeks.push(m);
  const toggle = (w) => setSel((s) => { const n = new Set(s); if (n.has(w)) n.delete(w); else n.add(w); return n; });
  return (
    <FormModal
      title="Istisno haftalar" description="Bayram yoki ta’til sababli haftalik hisobot talab qilinmaydigan haftalarni belgilang. Shu haftalar uchun kechikish eslatmasi chiqmaydi."
      fields={[{ name: 'reason', label: 'Sabab (majburiy)', type: 'textarea', rows: 2, required: true }]}
      onSubmit={async (v) => { await api.put(`/placements/${p.id}/exempt-weeks`, { weeks: [...sel].sort(), reason: v.reason, version: p.version }); toast('Istisno haftalar saqlandi'); onDone(); }}
      onClose={onClose}
    >
      <div className="search-list" role="group" aria-label="Haftalar">
        {weeks.map((w) => (
          <label key={w} className="check" style={{ padding: '6px 10px' }}>
            <input type="checkbox" checked={sel.has(w)} onChange={() => toggle(w)} />
            <span>{weekLabel(w)}</span>
          </label>
        ))}
      </div>
    </FormModal>
  );
};

export default PlacementView;
