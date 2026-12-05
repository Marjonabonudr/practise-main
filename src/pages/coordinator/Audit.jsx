import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { Empty, ErrorBox, Loading, PageHead, Pager } from '../../lib/ui';
import { fmtDateTime } from '../../lib/format';

const ACTION_UZ = {
  USER_INVITE: 'Taklif havolasi yaratildi', USER_REGISTERED: 'Akkaunt faollashtirildi', USER_STATUS_CHANGE: 'Akkaunt holati o‘zgardi', USER_RESET_LINK: 'Parol tiklash havolasi', USER_PASSWORD_RESET: 'Parol tiklandi', USER_PROFILE_UPDATE: 'Profil yangilandi',
  STUDENT_CREATE: 'O‘quvchi yaratildi', STUDENT_UPDATE: 'O‘quvchi yangilandi', STUDENT_ARCHIVE: 'O‘quvchi arxivlandi',
  COMPANY_CREATE: 'Kompaniya yaratildi', COMPANY_UPDATE: 'Kompaniya yangilandi', COMPANY_ARCHIVE: 'Kompaniya arxivlandi',
  PLACEMENT_CREATE: 'Amaliyot yaratildi', PLACEMENT_STATUS_CHANGE: 'Amaliyot holati o‘zgardi', PLACEMENT_MENTOR_CHANGE: 'Mentor almashtirildi', PLACEMENT_HIRING_CHANGE: 'Ishga olish natijasi o‘zgardi',
  PLACEMENT_EXEMPT_WEEKS: 'Istisno haftalar', PLACEMENT_FINAL_ASSESSMENT: 'Yakuniy baholash', PLACEMENT_FINAL_ASSESSMENT_ON_BEHALF: 'Yakuniy baholash (koordinator, mentor nomidan)',
  WORKLOG_ON_BEHALF: 'Qayd (koordinator, mentor nomidan)', WORKLOG_APPROVE: 'Qayd tasdiqlandi', WORKLOG_REJECT: 'Qayd qaytarildi', WORKLOG_APPROVE_ON_BEHALF: 'Qayd tasdiqlandi (koordinator)', WORKLOG_REJECT_ON_BEHALF: 'Qayd qaytarildi (koordinator)',
  WORKLOG_CORRECTION_REQUEST: 'Tuzatish so‘rovi', WORKLOG_CORRECTION_APPROVE: 'Tuzatish tasdiqlandi', WORKLOG_CORRECTION_REJECT: 'Tuzatish rad etildi', WORKLOG_CORRECTION_APPROVE_ON_BEHALF: 'Tuzatish tasdiqlandi (koordinator)', WORKLOG_CORRECTION_REJECT_ON_BEHALF: 'Tuzatish rad etildi (koordinator)',
  WEEKLY_GRADE: 'Haftalik baho', WEEKLY_GRADE_ON_BEHALF: 'Haftalik baho (koordinator, mentor nomidan)',
  ACTION_ITEM_CREATE: 'Muammo ochildi', ACTION_ITEM_UPDATE: 'Muammo yangilandi', SETTINGS_UPDATE: 'Sozlamalar yangilandi', CSV_EXPORT: 'CSV eksport',
};

// Audit jurnali: kim, qachon, nimani (eski -> yangi) va nima sababli o'zgartirgan
const Audit = () => {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    try { const r = await api.get('/audit-logs', { params: { page, limit: 50, action: action || undefined } }); setRows(r.data.data); setMeta(r.data.meta); } catch (e) { setError(errMsg(e)); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [page, action]);
  return (
    <>
      <PageHead title="Audit jurnali" desc="Muhim o‘zgarishlar: kim, qachon, nimani va nima sababli o‘zgartirgan" />
      <select className="select" style={{ maxWidth: 360 }} value={action} onChange={(e) => { setPage(1); setAction(e.target.value); }} aria-label="Amal turi">
        <option value="">Barcha amallar</option>
        {Object.entries(ACTION_UZ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <ErrorBox message={error} onRetry={load} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty icon="shield" title="Yozuv yo‘q" /> : (
        <div className="card table-scroll" style={{ padding: 0 }}>
          <table className="dtable">
            <thead><tr><th>Vaqt</th><th>Kim</th><th>Amal</th><th>Sabab</th><th>Tafsilot (eski → yangi)</th></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="u-small" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.createdAt)}</td>
                  <td>{a.user?.fullName || a.user?.email}<div className="u-muted u-small">{a.user?.role}</div></td>
                  <td>{ACTION_UZ[a.action] || a.action}</td>
                  <td>{a.reason}</td>
                  <td className="u-small" style={{ maxWidth: 360, overflowWrap: 'anywhere' }}>{a.details ? <code>{JSON.stringify(a.details)}</code> : '—'}</td>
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

export default Audit;
