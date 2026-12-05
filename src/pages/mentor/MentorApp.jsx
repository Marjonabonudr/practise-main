import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import RoleShell from '../RoleShell';
import PlacementView from '../shared/PlacementView';
import ProblemsPanel from '../shared/Problems';
import Notifications from '../shared/Notifications';
import { GradeFormModal } from '../shared/forms';
import { Empty, ErrorBox, FormModal, Loading, PageHead, Pager, Pill, Progress, StatCard, toast } from '../../lib/ui';
import { ATTENDANCE_UZ, STATUS_UZ, fmtDate, fmtHours, isHttpUrl, weekLabel } from '../../lib/format';

const ITEMS = [
  { key: 'home', label: 'Bosh ekran', icon: 'dashboard' },
  { key: 'interns', label: 'Amaliyotchilar', icon: 'users', parentOfPlacement: true },
  { key: 'problems', label: 'Muammolar', icon: 'alert' },
  { key: 'notifications', label: 'Eslatmalar', icon: 'bell' },
];

/* ---- Bosh ekran: tasdiq kutilayotgan qaydlar, baholanmagan haftalar, yakuni yaqin amaliyotlar ---- */
const Home = ({ navigate }) => {
  const [h, setH] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const load = async () => {
    setError('');
    try { setH((await api.get('/home')).data.data); } catch (e) { setError(errMsg(e)); }
  };
  useEffect(() => { load(); }, []);

  const act = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (e) { toast(errMsg(e), 'error'); } };

  if (error && !h) return <ErrorBox message={error} onRetry={load} />;
  if (!h) return <Loading />;
  const open = (id, tab) => navigate(`placement/${id}/${tab || 'overview'}`);

  return (
    <>
      <PageHead title="Bosh ekran" desc="Sizning amaliyotchilaringiz bo‘yicha hozir nima kutilmoqda" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 'var(--gap)' }}>
        <StatCard label="Tasdiq kutilayotgan qaydlar" value={h.pendingLogsTotal} icon="clock" tone="amber" />
        <StatCard label="Tuzatish so‘rovlari" value={h.pendingCorrections.length} icon="edit" tone="amber" />
        <StatCard label="Baholanmagan haftalar" value={h.ungradedTotal} icon="star" tone="info" />
        <StatCard label="Yakuni yaqin / muddati o‘tgan" value={h.endingSoon.length} icon="calendar" tone="info" />
        <StatCard label="Faol amaliyotchilar" value={h.placements.length} icon="users" tone="ok" />
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: '12px 14px' }}><b>Tasdiq kutilayotgan qaydlar</b></div>
        {h.pendingLogs.length === 0 ? <div style={{ padding: 16 }}><Empty icon="check" title="Hammasi ko‘rib chiqilgan" /></div> : h.pendingLogs.map((l) => (
          <div key={l.id} className="logrow">
            <div className="logrow__date"><b>{l.placement?.student?.fullName}</b><span className="u-muted u-small">{fmtDate(l.date)}</span></div>
            <div className="logrow__body">
              <span>{ATTENDANCE_UZ[l.attendance]} · {fmtHours(l.hours)} soat</span>
              {l.task && <span>{l.task}</span>}
              {l.resultUrl && isHttpUrl(l.resultUrl) && <a className="link" href={l.resultUrl} target="_blank" rel="noopener noreferrer nofollow">Natijaga havola</a>}
              {l.comment && <span className="u-muted u-small">Izoh: {l.comment}</span>}
            </div>
            <div className="logrow__actions">
              <Button size="xs" variant="primary" onClick={() => act(() => api.put(`/worklogs/${l.id}/approve`, { version: l.version }), 'Qayd tasdiqlandi')}>Tasdiqlash</Button>
              <Button size="xs" variant="outline" onClick={() => setModal({ kind: 'reject', log: l })}>Qaytarish</Button>
              <Button size="xs" variant="ghost" onClick={() => open(l.placementId, 'logs')}>Ochish</Button>
            </div>
          </div>
        ))}
      </div>

      {h.pendingCorrections.length > 0 && (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '12px 14px' }}><b>Tuzatish so‘rovlari (tasdiqlangan qayd uchun)</b></div>
          {h.pendingCorrections.map((c) => (
            <div key={c.id} className="logrow">
              <div className="logrow__date"><b>{c.workLog?.placement?.student?.fullName}</b><span className="u-muted u-small">{fmtDate(c.workLog?.date)}</span></div>
              <div className="logrow__body">
                <span><b>Sabab:</b> {c.reason}</span>
                <span>Eski: {ATTENDANCE_UZ[c.previous.attendance]}, {fmtHours(c.previous.hours)} soat → Yangi: {ATTENDANCE_UZ[c.proposed.attendance]}, {fmtHours(c.proposed.hours)} soat</span>
                {c.proposed.task && <span className="u-muted u-small">{c.proposed.task}</span>}
              </div>
              <div className="logrow__actions">
                <Button size="xs" variant="primary" onClick={() => act(() => api.put(`/worklogs/corrections/${c.id}/approve`, { version: c.version }), 'Yangi versiya tasdiqlandi')}>Tasdiqlash</Button>
                <Button size="xs" variant="outline" onClick={() => setModal({ kind: 'rejectCorr', corr: c })}>Rad etish</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: '12px 14px' }}><b>Baholanmagan haftalik hisobotlar</b></div>
        {h.ungradedReports.length === 0 ? <div style={{ padding: 16 }}><Empty icon="check" title="Baholanmagan hafta yo‘q" /></div> : h.ungradedReports.map((r) => (
          <div key={r.id} className="logrow">
            <div className="logrow__date"><b>{r.placement?.student?.fullName}</b><span className="u-muted u-small">{weekLabel(r.weekStartDate)}</span></div>
            <div className="logrow__body"><span>{r.reportText}</span>{r.isLate && <Pill tone="paused" dot={false}>Kech yuborilgan</Pill>}</div>
            <div className="logrow__actions"><Button size="xs" variant="primary" onClick={() => setModal({ kind: 'grade', report: r })}>Baholash</Button></div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: '12px 14px' }}><b>Yakuni yaqin yoki muddati o‘tgan amaliyotlar</b></div>
        {h.endingSoon.length === 0 ? <div style={{ padding: 16 }}><Empty icon="calendar" title="Yaqin muddatli amaliyot yo‘q" /></div> : h.endingSoon.map((p) => (
          <div key={p.id} className="logrow">
            <div className="logrow__date"><b>{p.student?.fullName}</b><span className="u-muted u-small">{fmtDate(p.endDate)}</span></div>
            <div className="logrow__body">
              <span>{p.calendar.overdueDays > 0 ? `Muddati ${p.calendar.overdueDays} kun o‘tgan` : `Tugashiga ${p.calendar.daysToEnd} kun`} — yakuniy suhbat va yakuniy baholash vaqti</span>
              <span className="u-muted u-small">{p.finalAssessment ? 'Yakuniy baholash kiritilgan' : 'Yakuniy baholash hali kiritilmagan'}</span>
            </div>
            <div className="logrow__actions"><Button size="xs" variant="outline" onClick={() => open(p.id, 'overview')}>Yakuniy baholash</Button></div>
          </div>
        ))}
      </div>

      {modal?.kind === 'reject' && (
        <FormModal title="Qaydni qaytarish" description={`${modal.log.placement?.student?.fullName} · ${fmtDate(modal.log.date)}`} fields={[{ name: 'comment', label: 'Izoh (majburiy)', type: 'textarea', required: true }]} submitLabel="Qaytarish"
          onSubmit={async (v) => { await api.put(`/worklogs/${modal.log.id}/reject`, { comment: v.comment, version: modal.log.version }); toast('Qayd qaytarildi'); setModal(null); load(); }} onClose={() => setModal(null)} />
      )}
      {modal?.kind === 'rejectCorr' && (
        <FormModal title="Tuzatish so‘rovini rad etish" fields={[{ name: 'comment', label: 'Izoh (majburiy)', type: 'textarea', required: true }]} submitLabel="Rad etish"
          onSubmit={async (v) => { await api.put(`/worklogs/corrections/${modal.corr.id}/reject`, { comment: v.comment, version: modal.corr.version }); toast('So‘rov rad etildi'); setModal(null); load(); }} onClose={() => setModal(null)} />
      )}
      {modal?.kind === 'grade' && <GradeFormModal report={modal.report} studentName={modal.report.placement?.student?.fullName} onClose={() => setModal(null)} onDone={() => { setModal(null); load(); }} />}
    </>
  );
};

/* ---- Amaliyotchilar ro'yxati ---- */
const Interns = ({ navigate }) => {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    try { const r = await api.get('/placements', { params: { page, limit: 25, status: status || undefined } }); setRows(r.data.data); setMeta(r.data.meta); } catch (e) { setError(errMsg(e)); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [page, status]);
  return (
    <>
      <PageHead title="Amaliyotchilar" desc="Sizga biriktirilgan amaliyotchilar" />
      <select className="select" style={{ maxWidth: 260 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="Holat">
        <option value="">Barcha holatlar</option>
        {Object.entries(STATUS_UZ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <ErrorBox message={error} onRetry={load} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty icon="users" title="Amaliyotchi yo‘q" /> : (
        <div className="card table-scroll" style={{ padding: 0 }}>
          <table className="dtable">
            <thead><tr><th>F.I.Sh.</th><th>Muddat</th><th>Soat</th><th>Progress</th><th>Holat</th><th /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.student?.fullName}</b><div className="u-muted u-small">{p.student?.field}</div></td>
                  <td className="u-small">{fmtDate(p.startDate)}<br />{fmtDate(p.endDate)}</td>
                  <td className="u-num">{fmtHours(p.progress.approvedHours)} / {fmtHours(p.progress.plannedHours)}</td>
                  <td style={{ minWidth: 120 }}><Progress percent={p.progress.completionPercent} /></td>
                  <td><Pill tone={p.status}>{STATUS_UZ[p.status]}</Pill></td>
                  <td><Button size="xs" variant="outline" onClick={() => navigate(`placement/${p.id}/overview`)}>Ochish</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />
    </>
  );
};

const MentorApp = ({ route, navigate, onLogout }) => (
  <RoleShell roleLabel="Mentor" items={ITEMS} defaultKey="home" route={route} navigate={navigate} onLogout={onLogout} crumbs={{ placement: 'Amaliyotchi kartochkasi' }}
    renderPage={({ key, arg, sub, me, refreshUnread }) => {
      if (key === 'placement') return <PlacementView key={arg} id={arg} role="mentor" me={me} initialTab={sub || 'overview'} onBack={() => navigate('interns')} />;
      if (key === 'interns') return <Interns navigate={navigate} />;
      if (key === 'problems') return (<><PageHead title="Muammolar" desc="Amaliyotchilaringiz bo‘yicha muammo kartalari" /><ProblemsPanel role="mentor" me={me} /></>);
      if (key === 'notifications') return <Notifications onOpenPlacement={(id) => navigate(`placement/${id}/overview`)} onChanged={refreshUnread} />;
      return <Home navigate={navigate} />;
    }} />
);

export default MentorApp;
