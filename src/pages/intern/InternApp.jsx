import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import RoleShell from '../RoleShell';
import PlacementView from '../shared/PlacementView';
import ProblemsPanel from '../shared/Problems';
import Notifications from '../shared/Notifications';
import { LogFormModal, ReportFormModal } from '../shared/forms';
import { Empty, ErrorBox, Loading, PageHead, Pill, Progress, StatCard } from '../../lib/ui';
import { ATTENDANCE_UZ, CRITERIA, LOG_PILL, LOG_UZ, STATUS_UZ, dayName, fmtDate, fmtDateTime, fmtHours, fmtNum, weekLabel } from '../../lib/format';

const ITEMS = [
  { key: 'home', label: 'Bosh ekran', icon: 'dashboard' },
  { key: 'logs', label: 'Kunlik qaydlar', icon: 'calendar' },
  { key: 'reports', label: 'Haftalik hisobotlar', icon: 'book' },
  { key: 'plan', label: 'Reja va natijalar', icon: 'target' },
  { key: 'problems', label: 'Muammolar', icon: 'alert' },
  { key: 'notifications', label: 'Eslatmalar', icon: 'bell' },
];

const NoPlacement = ({ home }) => (
  <>
    <PageHead title="Amaliyot" />
    <Empty icon="briefcase" title="Sizga hali amaliyot biriktirilmagan" text={home?.history?.length ? 'Oldingi amaliyotlaringiz yakunlangan.' : 'Koordinator sizni amaliyotga joylashtirgach, reja shu yerda ko‘rinadi.'} />
  </>
);

/* ---- Bosh ekran: bugungi qayd, hisobot muddati, tasdiq kutilayotgan/qaytarilgan qaydlar, mentor izohlari ---- */
const Home = ({ home, reload, navigate }) => {
  const [modal, setModal] = useState(null);
  const p = home.placement;
  if (!p) return <NoPlacement home={home} />;
  const te = home.todayEntry;
  const closeAndReload = () => { setModal(null); reload(); };

  const todayCard = () => {
    if (p.status !== 'ongoing') return <p className="u-muted">Amaliyot hozir “{STATUS_UZ[p.status]}” holatida — qayd kiritilmaydi.</p>;
    if (!te.scheduled && te.state === 'none') return <p className="u-muted">Bugun ish kuni emas (jadval bo‘yicha). Kerak bo‘lsa “Kunlik qaydlar” bo‘limidan boshqa kun uchun qayd kiriting.</p>;
    if (te.state === 'awaiting') return (<><Pill tone="paused">Qayd kutilmoqda</Pill><p>Bugungi ish kuni uchun qayd hali kiritilmagan.</p><Button variant="primary" onClick={() => setModal({ kind: 'log', date: te.date, scheduled: te.scheduled })}>Bugungi qaydni kiritish</Button></>);
    return (<div className="row-wrap"><Pill tone={LOG_PILL[te.state]}>{LOG_UZ[te.state]}</Pill><span>{ATTENDANCE_UZ[te.attendance]} · {fmtHours(te.hours)} soat</span>{['draft', 'rejected'].includes(te.state) && <Button size="xs" variant="outline" onClick={() => navigate('logs')}>Tuzatish</Button>}</div>);
  };

  return (
    <>
      <PageHead title="Bosh ekran" desc={`${p.company?.name} · mentor: ${p.mentor?.fullName || p.mentor?.email || '—'}`} actions={<Pill tone={p.status}>{STATUS_UZ[p.status]}</Pill>} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 'var(--gap)' }}>
        <StatCard label="Bajarilgan (tasdiqlangan) soat" value={`${fmtHours(p.progress.approvedHours)} / ${fmtHours(p.progress.plannedHours)}`} icon="clock" tone="ok" />
        <StatCard label="Qolgan soat" value={fmtHours(p.progress.remainingHours)} icon="activity" tone="info" />
        <StatCard label="Kalendar kun" value={p.calendar.overdueDays > 0 ? `+${p.calendar.overdueDays} kech` : `${p.calendar.daysToEnd} kun qoldi`} icon="calendar" tone="info" />
      </div>
      <div className="card"><Progress percent={p.progress.completionPercent} /><span className="u-muted u-small">Faqat mentor tasdiqlagan soatlar hisoblanadi.</span></div>

      <div className="card stack">
        <b>Bugun — {fmtDate(home.today)}, {dayName(home.today)}</b>
        {todayCard()}
      </div>

      {home.awaitingDays.length > 0 && (
        <div className="card stack">
          <b>Qayd kutilayotgan kunlar ({home.awaitingDays.length})</b>
          <span className="u-muted u-small">Hisobot yo‘qligi “sababsiz kelmadi” degani emas. Qaydni kiritsangiz mentor tasdiqlaydi.</span>
          <div className="row-wrap">{home.awaitingDays.slice(0, 10).map((d) => <Button key={d.date} size="xs" variant="outline" onClick={() => setModal({ kind: 'log', date: d.date, scheduled: true })}>{fmtDate(d.date)}</Button>)}</div>
        </div>
      )}

      <div className="card stack">
        <b>Haftalik hisobot</b>
        {home.nextReport ? (
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span>Hafta {weekLabel(home.nextReport.weekStartDate)} · muddat: <b>{fmtDateTime(home.nextReport.reportDeadline)}</b> {home.nextReport.overdue && <Pill tone="terminated">Muddati o‘tgan</Pill>}</span>
            {p.status === 'ongoing' && <Button variant="primary" onClick={() => setModal({ kind: 'report', week: home.nextReport.weekStartDate })}>Hisobot yuborish</Button>}
          </div>
        ) : <span className="u-muted">Topshirilmagan hisobot yo‘q.</span>}
      </div>

      {(home.rejectedLogs.length > 0 || home.rejectedCorrections.length > 0) && (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '12px 14px' }}><b>Mentor izohlari — tuzatish kerak</b></div>
          {home.rejectedLogs.map((l) => (
            <div key={l.id} className="logrow">
              <div className="logrow__date"><b>{fmtDate(l.date)}</b><span className="u-muted u-small">{dayName(l.date)}</span></div>
              <div className="logrow__body"><Pill tone="terminated">Qaytarildi</Pill><div className="note note--danger">{l.rejectionComment}</div></div>
              <div className="logrow__actions"><Button size="xs" variant="primary" onClick={() => setModal({ kind: 'edit', date: l.date, log: l })}>Tuzatish va yuborish</Button></div>
            </div>
          ))}
          {home.rejectedCorrections.map((c) => (
            <div key={c.id} className="logrow">
              <div className="logrow__date"><b>{fmtDate(c.workLog?.date)}</b></div>
              <div className="logrow__body"><Pill tone="terminated">Tuzatish so‘rovi rad etildi</Pill><div className="note">{c.decisionComment}</div></div>
              <div className="logrow__actions" />
            </div>
          ))}
        </div>
      )}
      {home.pendingCorrections > 0 && <div className="note">{home.pendingCorrections} ta tuzatish so‘rovingiz mentor ko‘rib chiqishini kutmoqda (tasdiqlanguncha eski qiymat hisoblanadi).</div>}

      {home.recentGrades.length > 0 && (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '12px 14px' }}><b>So‘nggi baholar va mentor tavsiyalari</b></div>
          {home.recentGrades.map((r) => (
            <div key={r.id} className="logrow">
              <div className="logrow__date"><b>{weekLabel(r.weekStartDate)}</b><span className="u-muted u-small">{r.averageScore === null ? 'baho yo‘q' : `o‘rtacha ${fmtNum(r.averageScore)}`}</span></div>
              <div className="logrow__body">
                <div className="row-wrap">{CRITERIA.map(([k, l]) => <span key={k} className="u-small">{l}: <span className={`score-chip ${r[k] && r[k] <= 2 ? 'score-chip--low' : ''}`}>{r[k] ?? '—'}</span></span>)}</div>
                {r.mentorRecommendation && <div className="note"><b>Mentor tavsiyasi:</b> {r.mentorRecommendation}</div>}
              </div>
              <div className="logrow__actions" />
            </div>
          ))}
        </div>
      )}

      {modal?.kind === 'log' && <LogFormModal placement={p} date={modal.date} scheduled={modal.scheduled} onClose={() => setModal(null)} onDone={closeAndReload} />}
      {modal?.kind === 'edit' && <LogFormModal placement={p} date={modal.date} log={modal.log} mode="edit" scheduled onClose={() => setModal(null)} onDone={closeAndReload} />}
      {modal?.kind === 'report' && <ReportFormModal placementId={p.id} weekStartDate={modal.week} onClose={() => setModal(null)} onDone={closeAndReload} />}
    </>
  );
};

const InternApp = ({ route, navigate, onLogout }) => {
  const [home, setHome] = useState(null);
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    try { setHome((await api.get('/home')).data.data); } catch (e) { setError(errMsg(e)); }
  };
  useEffect(() => { load(); }, []);

  return (
    <RoleShell roleLabel="Amaliyotchi" items={ITEMS} defaultKey="home" route={route} navigate={navigate} onLogout={onLogout}
      renderPage={({ key, me, refreshUnread }) => {
        if (key === 'notifications') return <Notifications onChanged={refreshUnread} />;
        if (error) return <ErrorBox message={error} onRetry={load} />;
        if (!home) return <Loading />;
        if (!home.placement) return <NoPlacement home={home} />;
        const id = home.placement.id;
        if (key === 'logs') return <><PageHead title="Kunlik qaydlar" desc="Har ish kuni uchun qayd kiriting; mentor tasdiqlagan soatlar hisoblanadi" /><PlacementView key="logs" id={id} role="intern" me={me} tabs={['logs']} initialTab="logs" /></>;
        if (key === 'reports') return <><PageHead title="Haftalik hisobotlar" desc="Natijalar, ko‘nikmalar, qiyinchiliklar va keyingi hafta rejasi" /><PlacementView key="reports" id={id} role="intern" me={me} tabs={['reports']} initialTab="reports" /></>;
        if (key === 'plan') return <><PageHead title="Reja va natijalar" /><PlacementView key="plan" id={id} role="intern" me={me} tabs={['overview']} initialTab="overview" /></>;
        if (key === 'problems') return <><PageHead title="Muammolar" desc="Sizga tegishli muammo kartalari" /><ProblemsPanel placement={{ ...home.placement, student: home.student }} role="intern" me={me} /></>;
        return <Home home={home} reload={load} navigate={navigate} />;
      }} />
  );
};

export default InternApp;
