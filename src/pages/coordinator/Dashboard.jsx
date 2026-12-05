import React, { useEffect, useState } from 'react';
import api, { downloadFile, errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { Empty, ErrorBox, Loading, PageHead, Pager, Pill, Progress, StatCard, toast } from '../../lib/ui';
import { HIRING_UZ, STATUS_UZ, fmtDate, fmtHours, fmtNum } from '../../lib/format';
import PlacementCreate from './PlacementCreate';

const EMPTY = { search: '', status: '', companyId: '', mentorId: '', field: '', hiringStatus: '', dateFrom: '', dateTo: '' };

// TZ 5: 6 ta asosiy raqam + jadval (qidiruv, filtrlar, 25/50 sahifalash) + CSV eksport (xuddi shu filtrlar bilan)
const Dashboard = ({ onOpenPlacement }) => {
  const [stats, setStats] = useState(null);
  const [table, setTable] = useState(null);
  const [meta, setMeta] = useState(null);
  const [filters, setFilters] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [companies, setCompanies] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState(false);

  const params = () => Object.fromEntries(Object.entries(applied).filter(([, v]) => v));
  const loadStats = async () => { try { setStats((await api.get('/dashboard/stats')).data.data); } catch (e) { setError(errMsg(e)); } };
  const loadTable = async () => {
    setError('');
    try {
      const r = await api.get('/dashboard/table', { params: { ...params(), page, limit } });
      setTable(r.data.data);
      setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
  };
  useEffect(() => {
    loadStats();
    Promise.all([api.get('/companies', { params: { limit: 100 } }), api.get('/users', { params: { role: 'mentor', limit: 100 } })])
      .then(([c, m]) => { setCompanies(c.data.data); setMentors(m.data.data); })
      .catch((e) => setError(errMsg(e)));
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadTable(); }, [applied, page, limit]);

  const set = (k, v) => setFilters((s) => ({ ...s, [k]: v }));
  const apply = (e) => { e?.preventDefault(); setPage(1); setApplied(filters); };
  const reset = () => { setFilters(EMPTY); setApplied(EMPTY); setPage(1); };
  const exportCsv = async () => {
    setExporting(true);
    try { await downloadFile('/dashboard/export', params(), 'amaliyot_hisobot.csv'); toast('CSV yuklab olindi (joriy filtrlar bo‘yicha)'); } catch (e) { toast(errMsg(e), 'error'); } finally { setExporting(false); }
  };
  const visibleMentors = filters.companyId ? mentors.filter((m) => m.companyId === filters.companyId) : mentors;

  return (
    <>
      <PageHead title="Boshqaruv paneli" desc="Amaliyotlar, soatlar va ishga olish natijalari" actions={<>
        <Button variant="outline" icon="download" loading={exporting} onClick={exportCsv}>CSV eksport</Button>
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>Yangi amaliyot</Button>
      </>} />

      <div className="grid grid--stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 'var(--gap)' }}>
        <StatCard label="Noyob o‘quvchilar" value={stats?.uniqueStudents ?? '—'} icon="users" tone="info" />
        <StatCard label="Faol joylashtirishlar" value={stats?.activePlacements ?? '—'} icon="briefcase" tone="ok" />
        <StatCard label="Yakunlangan amaliyotlar" value={stats?.completedPlacements ?? '—'} icon="check-circle" tone="info" />
        <StatCard label="Faol hamkor kompaniyalar" value={stats?.activeCompanies ?? '—'} icon="building" tone="info" />
        <StatCard label="Taklif olganlar" value={stats?.offeredStudents ?? '—'} icon="award" tone="ok" />
        <StatCard label="Ish boshlaganlar" value={stats?.startedWork ?? '—'} icon="trending-up" tone="ok" />
      </div>

      <form className="card dash-filters dash-filters--wrap" onSubmit={apply} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
        <input className="input" style={{ flex: '1 1 200px' }} placeholder="O‘quvchi ismi bo‘yicha qidirish" value={filters.search} onChange={(e) => set('search', e.target.value)} aria-label="Qidirish" />
        <select className="select" style={{ flex: '1 1 170px' }} value={filters.status} onChange={(e) => set('status', e.target.value)} aria-label="Amaliyot holati">
          <option value="">Barcha holatlar</option>
          {Object.entries(STATUS_UZ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="select" style={{ flex: '1 1 170px' }} value={filters.companyId} onChange={(e) => { set('companyId', e.target.value); set('mentorId', ''); }} aria-label="Kompaniya">
          <option value="">Barcha kompaniyalar</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="select" style={{ flex: '1 1 170px' }} value={filters.mentorId} onChange={(e) => set('mentorId', e.target.value)} aria-label="Mentor">
          <option value="">Barcha mentorlar</option>
          {visibleMentors.map((m) => <option key={m.id} value={m.id}>{m.fullName || m.email}</option>)}
        </select>
        <input className="input" style={{ flex: '1 1 140px' }} placeholder="Yo‘nalish" value={filters.field} onChange={(e) => set('field', e.target.value)} aria-label="Yo‘nalish" />
        <select className="select" style={{ flex: '1 1 170px' }} value={filters.hiringStatus} onChange={(e) => set('hiringStatus', e.target.value)} aria-label="Ishga olish holati">
          <option value="">Ishga olish: hammasi</option>
          {Object.entries(HIRING_UZ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="u-small u-muted" style={{ flex: '1 1 140px' }}>Dan<input type="date" className="input" value={filters.dateFrom} onChange={(e) => set('dateFrom', e.target.value)} /></label>
        <label className="u-small u-muted" style={{ flex: '1 1 140px' }}>Gacha<input type="date" className="input" value={filters.dateTo} onChange={(e) => set('dateTo', e.target.value)} /></label>
        <Button type="submit" variant="primary" icon="search">Qidirish</Button>
        <Button variant="ghost" onClick={reset}>Tozalash</Button>
      </form>

      <ErrorBox message={error} onRetry={() => { loadStats(); loadTable(); }} />
      {!table ? <Loading /> : table.length === 0 ? (
        <Empty icon="search" title="Hech narsa topilmadi" text="Filtrlarni o‘zgartiring yoki yangi amaliyot qo‘shing." />
      ) : (
        <div className="card table-scroll" style={{ padding: 0 }}>
          <table className="dtable">
            <thead>
              <tr><th>F.I.Sh. / yo‘nalish</th><th>Kompaniya / mentor</th><th>Muddat</th><th>Reja / tasdiqlangan</th><th>Progress</th><th>Oxirgi baho</th><th>Holat</th><th>Ishga olish</th><th /></tr>
            </thead>
            <tbody>
              {table.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.student?.fullName}</b><div className="u-muted u-small">{p.student?.field}</div></td>
                  <td>{p.company?.name}<div className="u-muted u-small">{p.mentor?.fullName || p.mentor?.email}</div></td>
                  <td className="u-small">{fmtDate(p.startDate)}<br />{fmtDate(p.endDate)}{p.calendar?.overdueDays > 0 && <div className="u-small" style={{ color: 'var(--danger)' }}>muddati {p.calendar.overdueDays} kun o‘tgan</div>}</td>
                  <td className="u-num">{fmtHours(p.progress?.plannedHours)} / {fmtHours(p.progress?.approvedHours)} s</td>
                  <td style={{ minWidth: 120 }}><Progress percent={p.progress?.completionPercent} /></td>
                  <td className="u-num">{p.lastWeeklyAverage === null || p.lastWeeklyAverage === undefined ? '—' : fmtNum(p.lastWeeklyAverage)}</td>
                  <td><Pill tone={p.status}>{STATUS_UZ[p.status]}</Pill></td>
                  <td><Pill tone="neutral">{HIRING_UZ[p.hiringStatus]}</Pill></td>
                  <td><Button size="xs" variant="outline" onClick={() => onOpenPlacement(p.id)}>Kartochka</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <label className="u-small u-muted">Sahifada: <select className="select" style={{ width: 90, display: 'inline-block' }} value={limit} onChange={(e) => { setPage(1); setLimit(Number(e.target.value)); }}><option value={25}>25</option><option value={50}>50</option></select></label>
      </div>
      <Pager meta={meta} onPage={setPage} />

      {creating && <PlacementCreate onClose={() => setCreating(false)} onCreated={(p) => { setCreating(false); toast('Amaliyot yaratildi'); loadStats(); loadTable(); onOpenPlacement(p.id); }} />}
    </>
  );
};

export default Dashboard;
