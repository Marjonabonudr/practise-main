import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errMsg } from '../../api';
import Header from '../../components/Header/header';
import Sidebar from '../../components/Sidebar/sidebar';
import ProblemCard from '../../components/ProblemCard/ProblemCard';
import Button from '../../components/ui/Button';
import Icon from '../../components/ui/Icon';
import Modal from '../../components/ui/Modal';
import { Field, TextField, SelectField, Checkbox } from '../../components/ui/FormField';
import './dashboard.css';

const STATUS_UZ = {
  placed: 'Joylashtirildi',
  ongoing: 'Davom etmoqda',
  paused: 'Vaqtincha to‘xtatildi',
  terminated: 'Muddatidan oldin tugatildi',
  completed: 'Yakunlandi',
};

const WEEKDAYS = [
  [1, 'Du'],
  [2, 'Se'],
  [3, 'Ch'],
  [4, 'Pa'],
  [5, 'Ju'],
  [6, 'Sh'],
  [7, 'Ya'],
];

const fmtDate = (s) => (s ? s.split('-').reverse().join('.') : '—');
const list = (res) => res?.data?.data ?? [];

// Backendning jadval bilan bir xil mantiqi: reja soati jadvaldan hisoblanadi
const calcHours = (f) => {
  if (!f.startDate || !f.endDate || f.endDate < f.startDate || !f.dailyHours) return 0;
  const ex = new Set(f.excludedDates.split(',').map((s) => s.trim()).filter(Boolean));
  let n = 0;
  for (
    let d = new Date(`${f.startDate}T00:00:00Z`);
    d <= new Date(`${f.endDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    const wd = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    if (f.workDays.includes(wd) && !ex.has(d.toISOString().slice(0, 10))) n += 1;
  }
  return n * Number(f.dailyHours);
};

const emptyStudent = { fullName: '', email: '', phone: '', field: '', group: '' };
const emptyCompany = { name: '', field: '', address: '', contact: '' };
const emptyPlacement = {
  studentId: '',
  companyId: '',
  mentorId: '',
  startDate: '',
  endDate: '',
  workDays: [1, 2, 3, 4, 5],
  dailyHours: '4',
  excludedDates: '',
  format: 'office',
  goals: '',
  plannedHours: '',
  plannedHoursReason: '',
};

const ACTION_VARIANT = {
  ongoing: 'primary',
  paused: 'outline',
  completed: 'accent',
  terminated: 'danger',
};

const Dashboard = ({ onLogout }) => {
  const { t } = useTranslation();
  const token = localStorage.getItem('token');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({});
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [filters, setFilters] = useState({ search: '', status: '', companyId: '', limit: 25, page: 1 });
  const [studentsList, setStudentsList] = useState([]);
  const [companiesList, setCompaniesList] = useState([]);
  const [problems, setProblems] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const [studentOpen, setStudentOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);
  const [placementOpen, setPlacementOpen] = useState(false);
  const [studentForm, setStudentForm] = useState(emptyStudent);
  const [companyForm, setCompanyForm] = useState(emptyCompany);
  const [placementForm, setPlacementForm] = useState(emptyPlacement);

  const loadTable = useCallback(async (f) => {
    const params = { ...f };
    Object.keys(params).forEach((k) => params[k] === '' && delete params[k]);
    const res = await api.get('/dashboard/table', { params });
    setRows(list(res));
    setMeta(res.data.meta || { total: 0, page: 1, totalPages: 1 });
  }, []);

  // Bittasi xato bersa, qolganlari baribir ko'rinadi
  const loadAll = useCallback(
    async (f) => {
      const calls = await Promise.allSettled([
        api.get('/dashboard/stats').then((r) => setStats(r.data.data || {})),
        loadTable(f),
        api.get('/students', { params: { limit: 100 } }).then((r) => setStudentsList(list(r))),
        api.get('/companies', { params: { limit: 100 } }).then((r) => setCompaniesList(list(r))),
        api.get('/action-items', { params: { limit: 50 } }).then((r) => setProblems(list(r))),
      ]);
      const failed = calls.find((c) => c.status === 'rejected');
      setLoadError(failed ? `Yuklashda xatolik: ${errMsg(failed.reason)}` : '');
    },
    [loadTable]
  );

  useEffect(() => {
    if (token) loadAll(filters);
    else setLoadError('Tizimga kirilmagan (token topilmadi).');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const applyFilters = (patch) => {
    const next = { ...filters, page: 1, ...patch };
    setFilters(next);
    loadTable(next).catch((e) => setLoadError(errMsg(e)));
  };
  const goPage = (page) => applyFilters({ page });
  const refresh = () => loadAll(filters);

  // ---------- CSV (jadvaldagi filtrlar bilan bir xil) ----------
  const handleCSVExport = async () => {
    try {
      const { search, status, companyId } = filters;
      const params = { search, status, companyId };
      Object.keys(params).forEach((k) => !params[k] && delete params[k]);
      const res = await api.get('/dashboard/export', { params, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `amaliyot-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      let msg = errMsg(err);
      if (err.response?.data instanceof Blob) {
        try {
          msg = JSON.parse(await err.response.data.text()).message;
        } catch {
          /* e'tiborsiz */
        }
      }
      alert('CSV yuklab bo‘lmadi: ' + msg);
    }
  };

  // ---------- Taklif havolasi ----------
  const makeInvite = async (body) => {
    try {
      const res = await api.post('/users/invite', body);
      window.prompt(
        `Havola 72 soat amal qiladi. Nusxalab ${res.data.data.email} ga yuboring:`,
        res.data.data.inviteLink
      );
    } catch (err) {
      alert('Taklif yaratib bo‘lmadi: ' + errMsg(err));
    }
  };
  const inviteStudent = (s) => makeInvite({ role: 'intern', studentId: s.id, email: s.email });
  const inviteMentor = (c) => {
    const fullName = window.prompt('Mentor F.I.Sh.:');
    if (!fullName) return;
    const email = window.prompt('Mentor emaili:');
    if (!email) return;
    makeInvite({ role: 'mentor', companyId: c.id, fullName, email });
  };

  // ---------- O'quvchi / kompaniya ----------
  const archive = async (path, id, label) => {
    if (!window.confirm(`${label}ni arxivlashni tasdiqlaysizmi? (tarix saqlanadi)`)) return;
    try {
      await api.delete(`${path}/${id}`);
      await refresh();
    } catch (err) {
      alert('Xatolik: ' + errMsg(err));
    }
  };

  const submitStudent = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/students', { ...studentForm, phone: studentForm.phone.replace(/[^0-9+]/g, '') });
      setStudentOpen(false);
      setStudentForm(emptyStudent);
      await refresh();
    } catch (err) {
      alert('Xatolik: ' + errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const submitCompany = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/companies', companyForm);
      setCompanyOpen(false);
      setCompanyForm(emptyCompany);
      await refresh();
    } catch (err) {
      alert('Xatolik: ' + errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  // ---------- Amaliyot yaratish ----------
  const openPlacement = () => {
    setPlacementForm(emptyPlacement);
    setMentors([]);
    setPlacementOpen(true);
  };

  const pickCompany = async (companyId) => {
    setPlacementForm((f) => ({ ...f, companyId, mentorId: '' }));
    if (!companyId) return setMentors([]);
    try {
      const r = await api.get('/users', { params: { role: 'mentor', status: 'active', companyId } });
      setMentors(list(r));
    } catch (err) {
      alert(errMsg(err));
    }
  };

  const toggleDay = (d) =>
    setPlacementForm((f) => ({
      ...f,
      workDays: f.workDays.includes(d)
        ? f.workDays.filter((x) => x !== d)
        : [...f.workDays, d].sort(),
    }));

  const autoHours = calcHours(placementForm);

  const submitPlacement = async (e) => {
    e.preventDefault();
    setSaving(true);
    const f = placementForm;
    const body = {
      studentId: f.studentId,
      companyId: f.companyId,
      mentorId: f.mentorId,
      startDate: f.startDate,
      endDate: f.endDate,
      workDays: f.workDays,
      dailyHours: Number(f.dailyHours),
      format: f.format,
      excludedDates: f.excludedDates.split(',').map((s) => s.trim()).filter(Boolean),
      goals: f.goals.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    if (f.plannedHours && Number(f.plannedHours) !== autoHours) {
      body.plannedHours = Number(f.plannedHours);
      body.plannedHoursReason = f.plannedHoursReason;
    }
    try {
      await api.post('/placements', body);
      setPlacementOpen(false);
      await refresh();
    } catch (err) {
      alert('Xatolik: ' + errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  // ---------- Amaliyot holatini o'zgartirish ----------
  const changeStatus = async (row, status) => {
    const body = { status, version: row.version };
    const needReason =
      ['paused', 'terminated'].includes(status) || ['completed', 'terminated'].includes(row.status);
    if (needReason) {
      const r = window.prompt('Sabab (majburiy):');
      if (!r) return;
      body.reason = r;
    }
    if (status === 'completed') {
      const c = window.prompt('Yakuniy xulosa (majburiy):');
      if (!c) return;
      body.conclusion = c;
      if (!needReason) {
        const r = window.prompt(
          'Reja soati to‘liq bajarilmagan bo‘lsa, sabab (aks holda bo‘sh qoldiring):'
        );
        if (r) body.reason = r;
      }
    }
    if (row.status === 'paused' && status === 'ongoing') {
      const d = window.prompt('Yangi tugash sanasi (YYYY-MM-DD):', row.endDate);
      if (!d) return;
      body.newEndDate = d;
    }
    try {
      await api.put(`/placements/${row.id}/status`, body);
      await refresh();
    } catch (err) {
      alert('Xatolik: ' + errMsg(err));
    }
  };

  const actionsFor = (row) =>
    ({
      placed: [['Boshlash', 'ongoing']],
      ongoing: [
        ['To‘xtatish', 'paused'],
        ['Yakunlash', 'completed'],
        ['Erta tugatish', 'terminated'],
      ],
      paused: [
        ['Davom ettirish', 'ongoing'],
        ['Erta tugatish', 'terminated'],
      ],
      completed: [['Qayta ochish', 'ongoing']],
      terminated: [['Qayta ochish', 'ongoing']],
    }[row.status] || []);

  const problemCards = problems.map((a) => ({
    id: a.id,
    title: a.placement?.student?.fullName
      ? `${a.placement.student.fullName} — yordam vazifasi`
      : 'Muammo kartasi',
    description: a.description,
    responsible: a.responsible?.fullName || a.responsible?.email || '—',
    status: a.status === 'in_progress' ? 'progress' : a.status,
    deadline: fmtDate(a.dueDate),
  }));

  const freeStudents = studentsList.filter((s) => !s.hasActivePlacement);

  const navCounts = {
    placements: meta.total ?? 0,
    students: studentsList.length,
    companies: companiesList.length,
    problems: problemCards.length,
  };

  const statItems = [
    {
      label: t('statUniqueStudents'),
      value: stats.uniqueStudents ?? 0,
      icon: 'users',
      tone: 'info',
    },
    {
      label: t('statActivePlacements'),
      value: stats.activePlacements ?? 0,
      icon: 'activity',
      tone: 'ok',
    },
    {
      label: t('statOffered'),
      value: stats.offeredStudents ?? 0,
      icon: 'award',
      tone: 'amber',
    },
    {
      label: t('statStartedWork'),
      value: stats.startedWork ?? 0,
      icon: 'briefcase',
      tone: 'purple',
    },
  ];

  return (
    <div className="shell">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        counts={navCounts}
        onLogout={onLogout}
      />

      <div className="shell__main">
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          counts={navCounts}
          onLogout={onLogout}
        />

        <main className="page">
          {loadError && (
            <div className="alert alert--error" role="alert">
              <span className="alert__icon">
                <Icon name="alert" size={18} />
              </span>
              <span>{loadError}</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <>
              <div className="page__head">
                <div>
                  <h1 className="page__title">{t('dashboardTitle')}</h1>
                  <p className="page__desc">{t('dashboardDesc')}</p>
                </div>
                <div className="page__actions">
                  <Button variant="outline" icon="download" onClick={handleCSVExport}>
                    {t('csvExport')}
                  </Button>
                  <Button variant="primary" icon="plus" onClick={openPlacement}>
                    {t('newPlacement')}
                  </Button>
                </div>
              </div>

              <section className="grid grid--stats" aria-label="Asosiy ko'rsatkichlar">
                {statItems.map((item) => (
                  <div key={item.label} className={`card stat-card stat-card--${item.tone}`}>
                    <div className="stat-card__top">
                      <span className="u-eyebrow">{item.label}</span>
                      <span className={`stat-card__icon stat-card__icon--${item.tone}`}>
                        <Icon name={item.icon} size={17} />
                      </span>
                    </div>
                    <div className="stat-card__value u-num">{item.value}</div>
                  </div>
                ))}
              </section>

              <section className="grid grid--main">
                <div className="panel">
                  <div className="panel__head">
                    <div className="panel__title">
                      <span>{t('monitoringTitle')}</span>
                      <span className="pill pill--neutral">{meta.total ?? 0}</span>
                    </div>
                  </div>

                  <div className="panel__body">
                    <form
                      className="dash-filters"
                      onSubmit={(e) => {
                        e.preventDefault();
                        applyFilters({});
                      }}
                    >
                      <div className="input-wrap dash-filters__search">
                        <span className="input-wrap__icon">
                          <Icon name="search" size={15} />
                        </span>
                        <input
                          className="input input--sm"
                          placeholder={t('searchPlaceholder')}
                          value={filters.search}
                          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        />
                      </div>

                      <select
                        className="select select--sm dash-filters__select"
                        value={filters.status}
                        onChange={(e) => applyFilters({ status: e.target.value })}
                      >
                        <option value="">{t('allStatuses')}</option>
                        {Object.entries(STATUS_UZ).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>

                      <select
                        className="select select--sm dash-filters__select"
                        value={filters.companyId}
                        onChange={(e) => applyFilters({ companyId: e.target.value })}
                      >
                        <option value="">{t('allCompanies')}</option>
                        {companiesList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        className="select select--sm dash-filters__limit"
                        value={filters.limit}
                        onChange={(e) => applyFilters({ limit: Number(e.target.value) })}
                      >
                        <option value={25}>25 ta</option>
                        <option value={50}>50 ta</option>
                      </select>

                      <Button type="submit" variant="primary" size="sm" icon="search">
                        {t('search')}
                      </Button>
                    </form>
                  </div>

                  <div className="table-scroll">
                    <table className="dtable">
                      <thead>
                        <tr>
                          <th>Talaba</th>
                          <th>Kompaniya / Mentor</th>
                          <th>Muddat</th>
                          <th>Tasdiqlangan / Reja</th>
                          <th>Oxirgi baho</th>
                          <th>Holat</th>
                          <th className="u-right">Amallar</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan="7">
                              <div className="empty">
                                <div className="empty__icon">
                                  <Icon name="inbox" size={20} />
                                </div>
                                <div className="empty__title">{t('noPlacements')}</div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          rows.map((row) => {
                            const pct = Math.min(100, Math.max(0, row.progress?.completionPercent ?? 0));
                            return (
                              <tr key={row.id}>
                                <td>
                                  <div className="dtable__cell-stack">
                                    <span className="dtable__primary">{row.student?.fullName}</span>
                                    <span className="dtable__sub">{row.student?.field || '—'}</span>
                                  </div>
                                </td>
                                <td>
                                  <div className="dtable__cell-stack">
                                    <span>{row.company?.name || '—'}</span>
                                    <span className="dtable__sub">
                                      {row.mentor?.fullName || row.mentor?.email || '—'}
                                    </span>
                                  </div>
                                </td>
                                <td className="u-nowrap">
                                  <div className="dtable__cell-stack">
                                    <span className="u-mono u-small">
                                      {fmtDate(row.startDate)} — {fmtDate(row.endDate)}
                                    </span>
                                    {row.calendar?.overdueDays > 0 && (
                                      <span className="dtable__sub dash-overdue">
                                        {row.calendar.overdueDays} kun kechikdi
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <div className="progress">
                                    <div className="progress__track">
                                      <div className="progress__fill" style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="progress__value">{pct}%</span>
                                  </div>
                                  <div className="dtable__sub u-mono">
                                    {row.progress?.approvedHours ?? 0} / {row.progress?.plannedHours ?? 0} soat
                                    {row.progress?.overHours > 0 ? ` (+${row.progress.overHours})` : ''}
                                  </div>
                                </td>
                                <td className="u-mono">
                                  {row.lastWeeklyAverage ?? '—'}
                                  {row.lastWeeklyEvaluated ? (
                                    <span className="dtable__sub"> ({row.lastWeeklyEvaluated}/5)</span>
                                  ) : null}
                                </td>
                                <td>
                                  <span className={`pill pill--dot pill--${row.status}`}>
                                    {row.statusLabel || STATUS_UZ[row.status] || row.status}
                                  </span>
                                </td>
                                <td>
                                  <div className="dtable__actions">
                                    {actionsFor(row).map(([label, st]) => (
                                      <Button
                                        key={st + label}
                                        size="xs"
                                        variant={ACTION_VARIANT[st] || 'outline'}
                                        onClick={() => changeStatus(row, st)}
                                      >
                                        {label}
                                      </Button>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="panel__foot">
                    <span className="u-small u-muted u-mono">
                      {meta.page} / {meta.totalPages || 1} (jami {meta.total})
                    </span>
                    <div className="u-row">
                      <Button
                        size="sm"
                        variant="outline"
                        icon="chevron-left"
                        disabled={meta.page <= 1}
                        onClick={() => goPage(meta.page - 1)}
                      >
                        {t('prev')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        iconRight="chevron-right"
                        disabled={meta.page >= (meta.totalPages || 1)}
                        onClick={() => goPage(meta.page + 1)}
                      >
                        {t('next')}
                      </Button>
                    </div>
                  </div>
                </div>

                <aside className="panel">
                  <div className="panel__head">
                    <div className="panel__title">
                      <Icon name="alert" size={18} />
                      <span>{t('activeProblemsTitle')}</span>
                    </div>
                    <span className="pill pill--accent">{problemCards.length}</span>
                  </div>

                  <div className="panel__body dash-problems-list">
                    {problemCards.length === 0 ? (
                      <div className="empty">
                        <div className="empty__icon">
                          <Icon name="check-circle" size={20} />
                        </div>
                        <div className="empty__title">{t('noProblems')}</div>
                      </div>
                    ) : (
                      problemCards.map((p) => (
                        <ProblemCard
                          key={p.id}
                          title={p.title}
                          description={p.description}
                          responsible={p.responsible}
                          status={p.status}
                          deadline={p.deadline}
                        />
                      ))
                    )}
                  </div>
                </aside>
              </section>
            </>
          )}

          {activeTab === 'students' && (
            <>
              <div className="page__head">
                <div>
                  <h1 className="page__title">{t('studentsTitle')}</h1>
                  <p className="page__desc">{t('studentsDesc')}</p>
                </div>
                <div className="page__actions">
                  <Button variant="primary" icon="plus" onClick={() => setStudentOpen(true)}>
                    {t('newStudent')}
                  </Button>
                </div>
              </div>

              <div className="panel">
                <div className="panel__head">
                  <div className="panel__title">
                    <Icon name="users" size={18} />
                    <span>{t('students')}</span>
                    <span className="pill pill--neutral">{studentsList.length}</span>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="dtable">
                    <thead>
                      <tr>
                        <th>F.I.Sh.</th>
                        <th>Email</th>
                        <th>Telefon</th>
                        <th>Yo‘nalish</th>
                        <th>Guruh</th>
                        <th>Akkaunt</th>
                        <th className="u-right">Amal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentsList.length === 0 ? (
                        <tr>
                          <td colSpan="7">
                            <div className="empty">
                              <div className="empty__icon">
                                <Icon name="users" size={20} />
                              </div>
                              <div className="empty__title">{t('noStudents')}</div>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        studentsList.map((s) => (
                          <tr key={s.id}>
                            <td>
                              <span className="dtable__primary">{s.fullName}</span>
                            </td>
                            <td>{s.email}</td>
                            <td className="u-mono u-small">{s.phone}</td>
                            <td>{s.field}</td>
                            <td className="u-mono">{s.group || '—'}</td>
                            <td>
                              {s.hasAccount ? (
                                <span className="pill pill--dot pill--resolved">Ulangan</span>
                              ) : (
                                <span className="pill pill--neutral">Kutilmoqda</span>
                              )}
                            </td>
                            <td>
                              <div className="dtable__actions">
                                {!s.hasAccount && (
                                  <Button size="xs" variant="outline" icon="link" onClick={() => inviteStudent(s)}>
                                    Taklif havolasi
                                  </Button>
                                )}
                                <Button
                                  size="xs"
                                  variant="danger"
                                  icon="trash"
                                  onClick={() => archive('/students', s.id, 'Ushbu o‘quvchi profili')}
                                >
                                  Arxivlash
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {activeTab === 'companies' && (
            <>
              <div className="page__head">
                <div>
                  <h1 className="page__title">{t('companiesTitle')}</h1>
                  <p className="page__desc">{t('companiesDesc')}</p>
                </div>
                <div className="page__actions">
                  <Button variant="primary" icon="plus" onClick={() => setCompanyOpen(true)}>
                    {t('newCompany')}
                  </Button>
                </div>
              </div>

              <div className="panel">
                <div className="panel__head">
                  <div className="panel__title">
                    <Icon name="building" size={18} />
                    <span>{t('companies')}</span>
                    <span className="pill pill--neutral">{companiesList.length}</span>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="dtable">
                    <thead>
                      <tr>
                        <th>Nomi</th>
                        <th>Yo‘nalishi</th>
                        <th>Manzil</th>
                        <th>Aloqa</th>
                        <th className="u-right">Amal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {companiesList.length === 0 ? (
                        <tr>
                          <td colSpan="5">
                            <div className="empty">
                              <div className="empty__icon">
                                <Icon name="building" size={20} />
                              </div>
                              <div className="empty__title">{t('noCompanies')}</div>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        companiesList.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <span className="dtable__primary">{c.name}</span>
                            </td>
                            <td>{c.field}</td>
                            <td>{c.address}</td>
                            <td className="u-mono u-small">{c.contact}</td>
                            <td>
                              <div className="dtable__actions">
                                <Button size="xs" variant="outline" icon="plus" onClick={() => inviteMentor(c)}>
                                  Mentor taklifi
                                </Button>
                                <Button
                                  size="xs"
                                  variant="danger"
                                  icon="trash"
                                  onClick={() => archive('/companies', c.id, 'Ushbu kompaniya')}
                                >
                                  Arxivlash
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {activeTab === 'problems' && (
            <>
              <div className="page__head">
                <div>
                  <h1 className="page__title">{t('problemsTitle')}</h1>
                  <p className="page__desc">{t('problemsDesc')}</p>
                </div>
              </div>

              {problemCards.length === 0 ? (
                <div className="card">
                  <div className="empty">
                    <div className="empty__icon">
                      <Icon name="check-circle" size={22} />
                    </div>
                    <div className="empty__title">{t('noProblems')}</div>
                  </div>
                </div>
              ) : (
                <div className="grid grid--2">
                  {problemCards.map((p) => (
                    <ProblemCard
                      key={p.id}
                      title={p.title}
                      description={p.description}
                      responsible={p.responsible}
                      status={p.status}
                      deadline={p.deadline}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <Modal
        open={studentOpen}
        title="Yangi O‘quvchi Profili"
        description="O‘quvchi ma’lumotlarini kiriting. Keyin tizimga kirish havolasini yuborishingiz mumkin."
        onClose={() => setStudentOpen(false)}
        onSubmit={submitStudent}
        footer={
          <>
            <Button variant="outline" onClick={() => setStudentOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {saving ? t('saving') : t('save')}
            </Button>
          </>
        }
      >
        <TextField
          label="F.I.Sh."
          required
          value={studentForm.fullName}
          onChange={(v) => setStudentForm({ ...studentForm, fullName: v })}
          placeholder="Eshmatov Toshmat"
        />
        <TextField
          label="Email (akkaunt taklifi uchun)"
          type="email"
          required
          value={studentForm.email}
          onChange={(v) => setStudentForm({ ...studentForm, email: v })}
          placeholder="talaba@example.com"
        />
        <TextField
          label="Telefon"
          required
          value={studentForm.phone}
          onChange={(v) => setStudentForm({ ...studentForm, phone: v })}
          placeholder="+998901234567"
        />
        <div className="modal__grid">
          <TextField
            label="Yo‘nalish"
            required
            value={studentForm.field}
            onChange={(v) => setStudentForm({ ...studentForm, field: v })}
            placeholder="Backend Node.js"
          />
          <TextField
            label="Guruh"
            value={studentForm.group}
            onChange={(v) => setStudentForm({ ...studentForm, group: v })}
            placeholder="N-101"
          />
        </div>
      </Modal>

      <Modal
        open={companyOpen}
        title="Yangi Hamkor Kompaniya"
        description="Amaliyot o‘tash uchun hamkor tashkilotni ro‘yxatga oling."
        onClose={() => setCompanyOpen(false)}
        onSubmit={submitCompany}
        footer={
          <>
            <Button variant="outline" onClick={() => setCompanyOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {saving ? t('saving') : t('add')}
            </Button>
          </>
        }
      >
        <TextField
          label="Kompaniya nomi"
          required
          value={companyForm.name}
          onChange={(v) => setCompanyForm({ ...companyForm, name: v })}
        />
        <TextField
          label="Faoliyat sohasi"
          required
          value={companyForm.field}
          onChange={(v) => setCompanyForm({ ...companyForm, field: v })}
        />
        <TextField
          label="Manzil"
          required
          value={companyForm.address}
          onChange={(v) => setCompanyForm({ ...companyForm, address: v })}
        />
        <TextField
          label="Aloqa (telefon/email)"
          required
          value={companyForm.contact}
          onChange={(v) => setCompanyForm({ ...companyForm, contact: v })}
        />
      </Modal>

      <Modal
        open={placementOpen}
        wide
        title="Yangi Amaliyot (joylashtirish)"
        description="O‘quvchini kompaniya va mentorga biriktiring, jadval asosida soatlar avtomatik hisoblanadi."
        onClose={() => setPlacementOpen(false)}
        onSubmit={submitPlacement}
        footer={
          <>
            <Button variant="outline" onClick={() => setPlacementOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {saving ? t('saving') : t('create')}
            </Button>
          </>
        }
      >
        <SelectField
          label="O‘quvchi (faol amaliyoti yo‘qlar)"
          required
          placeholder="— tanlang —"
          value={placementForm.studentId}
          onChange={(v) => setPlacementForm({ ...placementForm, studentId: v })}
          options={freeStudents.map((s) => ({ value: s.id, label: s.fullName }))}
        />

        <div className="modal__grid">
          <SelectField
            label="Kompaniya"
            required
            placeholder="— tanlang —"
            value={placementForm.companyId}
            onChange={pickCompany}
            options={companiesList.map((c) => ({ value: c.id, label: c.name }))}
          />
          <SelectField
            label="Mentor (kompaniya mentorlari)"
            required
            placeholder={mentors.length ? '— tanlang —' : 'Mentor yo‘q: kompaniya qatoridan taklif yuboring'}
            value={placementForm.mentorId}
            onChange={(v) => setPlacementForm({ ...placementForm, mentorId: v })}
            options={mentors.map((m) => ({ value: m.id, label: m.fullName || m.email }))}
          />
        </div>

        <div className="modal__grid">
          <TextField
            label="Boshlanish sanasi"
            type="date"
            required
            value={placementForm.startDate}
            onChange={(v) => setPlacementForm({ ...placementForm, startDate: v })}
          />
          <TextField
            label="Tugash sanasi"
            type="date"
            required
            value={placementForm.endDate}
            onChange={(v) => setPlacementForm({ ...placementForm, endDate: v })}
          />
        </div>

        <Field label="Haftalik ish kunlari">
          <div className="dash-weekdays">
            {WEEKDAYS.map(([d, l]) => (
              <Checkbox
                key={d}
                label={l}
                checked={placementForm.workDays.includes(d)}
                onChange={() => toggleDay(d)}
              />
            ))}
          </div>
        </Field>

        <div className="modal__grid">
          <TextField
            label="Kunlik reja soati (0.5 qadam)"
            type="number"
            step="0.5"
            min="0.5"
            max="12"
            required
            value={placementForm.dailyHours}
            onChange={(v) => setPlacementForm({ ...placementForm, dailyHours: v })}
          />
          <SelectField
            label="Format"
            required
            value={placementForm.format}
            onChange={(v) => setPlacementForm({ ...placementForm, format: v })}
            options={[
              { value: 'office', label: 'Ofisda' },
              { value: 'remote', label: 'Masofaviy' },
              { value: 'hybrid', label: 'Aralash' },
            ]}
          />
        </div>

        <TextField
          label="Dam olish / istisno kunlar (YYYY-MM-DD, vergul bilan)"
          value={placementForm.excludedDates}
          onChange={(v) => setPlacementForm({ ...placementForm, excludedDates: v })}
          placeholder="2026-12-31, 2027-01-01"
        />

        <TextField
          as="textarea"
          rows={3}
          required
          label="Tekshiriladigan natijalar (3–5 ta, har biri yangi qatorda)"
          value={placementForm.goals}
          onChange={(v) => setPlacementForm({ ...placementForm, goals: v })}
        />

        <div className="alert alert--info">
          <span className="alert__icon">
            <Icon name="clock" size={16} />
          </span>
          <span>
            <strong>Jadvaldan hisoblangan reja:</strong>{' '}
            <span className="u-mono">{autoHours} soat</span>
          </span>
        </div>

        <TextField
          label="Qo‘lda tuzatish (ixtiyoriy)"
          type="number"
          value={placementForm.plannedHours}
          onChange={(v) => setPlacementForm({ ...placementForm, plannedHours: v })}
        />

        {placementForm.plannedHours && Number(placementForm.plannedHours) !== autoHours && (
          <TextField
            label="Tuzatish sababi (majburiy)"
            required
            value={placementForm.plannedHoursReason}
            onChange={(v) => setPlacementForm({ ...placementForm, plannedHoursReason: v })}
          />
        )}
      </Modal>
    </div>
  );
};

export default Dashboard;
