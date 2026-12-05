import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { Empty, ErrorBox, FormModal, Kv, LinkModal, Loading, PageHead, Pager, Pill, toast } from '../../lib/ui';
import { HIRING_UZ, STATUS_UZ, fmtDate, fmtHours } from '../../lib/format';
import PlacementCreate from './PlacementCreate';

const ACCOUNT_UZ = { none: 'Akkaunt yo‘q', active: 'Akkaunt faol', inactive: 'Akkaunt faolsiz' };
const studentFields = (s = {}) => [
  { name: 'fullName', label: 'F.I.Sh.', required: true, initial: s.fullName || '' },
  { name: 'email', label: 'Email', type: 'email', required: true, initial: s.email || '' },
  { name: 'phone', label: 'Telefon (+998…)', required: true, initial: s.phone || '' },
  { name: 'field', label: 'Yo‘nalish', required: true, initial: s.field || '' },
  { name: 'group', label: 'Guruh', initial: s.group || '' },
];

const Students = ({ onOpenPlacement }) => {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('active');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [card, setCard] = useState(null);

  const load = async () => {
    setError('');
    try {
      const r = await api.get('/students', { params: { page, limit: 50, search: q || undefined, status } });
      setRows(r.data.data);
      setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [page, q, status]);

  const openCard = async (id) => {
    try { setCard((await api.get(`/students/${id}`)).data.data); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const invite = async (s) => {
    try {
      const r = await api.post('/users/invite', { role: 'intern', studentId: s.id });
      setModal({ kind: 'link', title: 'Taklif havolasi', description: `${s.fullName} — ${r.data.data.email}`, link: r.data.data.inviteLink });
    } catch (e) { toast(errMsg(e), 'error'); }
  };
  const reset = async (userId, email) => {
    try {
      const r = await api.post(`/users/${userId}/reset-link`);
      setModal({ kind: 'link', title: 'Parolni tiklash havolasi', description: email, link: r.data.data.resetLink });
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <>
      <PageHead title="O‘quvchilar" desc="Profillar, akkaunt holati va amaliyot tarixi" actions={<Button variant="primary" icon="plus" onClick={() => setModal({ kind: 'create' })}>O‘quvchi qo‘shish</Button>} />
      <form className="card dash-filters" onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(search); }} style={{ display: 'flex', gap: 10 }}>
        <input className="input" placeholder="Ism, email, telefon, guruh yoki yo‘nalish" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Qidirish" />
        <select className="select" style={{ maxWidth: 200 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="Holat">
          <option value="active">Faol</option><option value="archive">Arxiv</option><option value="all">Hammasi</option>
        </select>
        <Button type="submit" variant="primary" icon="search">Qidirish</Button>
      </form>
      <ErrorBox message={error} onRetry={load} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty icon="users" title="O‘quvchi topilmadi" /> : (
        <div className="card table-scroll" style={{ padding: 0 }}>
          <table className="dtable">
            <thead><tr><th>F.I.Sh.</th><th>Yo‘nalish / guruh</th><th>Aloqa</th><th>Akkaunt</th><th>Amaliyot</th><th /></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td><b>{s.fullName}</b>{s.status === 'archive' && <> <Pill tone="neutral" dot={false}>Arxiv</Pill></>}</td>
                  <td>{s.field}<div className="u-muted u-small">{s.group || '—'}</div></td>
                  <td className="u-small">{s.email}<br />{s.phone}</td>
                  <td><Pill tone={s.accountStatus === 'active' ? 'resolved' : s.accountStatus === 'inactive' ? 'terminated' : 'neutral'}>{ACCOUNT_UZ[s.accountStatus]}</Pill></td>
                  <td>{s.hasActivePlacement ? <Pill tone="ongoing">Faol amaliyotda</Pill> : <span className="u-muted">—</span>}</td>
                  <td><div className="row-wrap"><Button size="xs" variant="outline" onClick={() => openCard(s.id)}>Kartochka</Button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />

      {modal?.kind === 'create' && (
        <FormModal title="Yangi o‘quvchi" fields={studentFields()} onSubmit={async (v) => { await api.post('/students', { ...v, group: v.group || undefined }); toast('O‘quvchi qo‘shildi'); setModal(null); load(); }} onClose={() => setModal(null)} />
      )}
      {modal?.kind === 'edit' && (
        <FormModal title="Profilni tahrirlash" fields={studentFields(modal.s)} onSubmit={async (v) => {
          const body = { fullName: v.fullName, phone: v.phone, field: v.field, group: v.group || null, version: modal.s.version };
          if (!modal.s.userId) body.email = v.email;
          await api.put(`/students/${modal.s.id}`, body);
          toast('Profil yangilandi'); setModal(null); setCard(null); load();
        }} onClose={() => setModal(null)}>
          {modal.s.userId && <div className="note">Akkaunt ulangani uchun email o‘zgartirilmaydi.</div>}
        </FormModal>
      )}
      {modal?.kind === 'archive' && (
        <FormModal title={modal.s.status === 'archive' ? 'Arxivdan qaytarish' : 'Arxivlash'} description={modal.s.fullName} danger={modal.s.status !== 'archive'} submitLabel="Tasdiqlash" onSubmit={async () => {
          await api.put(`/students/${modal.s.id}`, { status: modal.s.status === 'archive' ? 'active' : 'archive', version: modal.s.version });
          toast('Holat yangilandi'); setModal(null); setCard(null); load();
        }} onClose={() => setModal(null)}><p>Tarix saqlanadi. Faol amaliyoti bor o‘quvchini arxivlab bo‘lmaydi.</p></FormModal>
      )}
      {modal?.kind === 'account' && (
        <FormModal title={modal.next === 'inactive' ? 'Akkauntni faolsizlantirish' : 'Akkauntni faollashtirish'} description={modal.s.fullName} danger={modal.next === 'inactive'}
          fields={[{ name: 'reason', label: 'Sabab', type: 'textarea', rows: 2, required: true }]}
          onSubmit={async (v) => { await api.put(`/users/${modal.s.user.id}/status`, { status: modal.next, reason: v.reason, version: modal.s.user.version }); toast('Akkaunt holati yangilandi'); setModal(null); setCard(null); load(); }}
          onClose={() => setModal(null)}><p>Faolsizlantirilgan foydalanuvchi darhol tizimga kira olmaydi; avvalgi yozuvlari saqlanadi.</p></FormModal>
      )}
      {modal?.kind === 'link' && <LinkModal title={modal.title} description={modal.description} link={modal.link} onClose={() => setModal(null)} />}
      {modal?.kind === 'placement' && <PlacementCreate presetStudent={modal.s} onClose={() => setModal(null)} onCreated={(p) => { setModal(null); toast('Amaliyot yaratildi'); onOpenPlacement(p.id); }} />}

      {card && (
        <FormModal wide title={card.fullName} description={`${card.field}${card.group ? ` · ${card.group}` : ''}`} submitLabel="Yopish" onSubmit={async () => setCard(null)} onClose={() => setCard(null)}>
          <div className="kv-grid">
            <Kv label="Email">{card.email}</Kv><Kv label="Telefon">{card.phone}</Kv>
            <Kv label="Akkaunt">{card.user ? (card.user.status === 'active' ? 'Faol' : 'Faolsiz') : 'Hali taklif qabul qilinmagan'}</Kv>
          </div>
          <div className="row-wrap">
            <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'edit', s: card })}>Tahrirlash</Button>
            {!card.userId && card.status === 'active' && <Button size="sm" variant="outline" onClick={() => invite(card)}>Taklif havolasi</Button>}
            {card.user && <Button size="sm" variant="outline" onClick={() => reset(card.user.id, card.user.email)}>Parol tiklash havolasi</Button>}
            {card.user && <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'account', s: card, next: card.user.status === 'active' ? 'inactive' : 'active' })}>{card.user.status === 'active' ? 'Akkauntni faolsizlantirish' : 'Akkauntni faollashtirish'}</Button>}
            {card.status === 'active' && !card.placements.some((p) => ['placed', 'ongoing', 'paused'].includes(p.status)) && <Button size="sm" variant="primary" onClick={() => setModal({ kind: 'placement', s: card })}>Amaliyotga joylashtirish</Button>}
            <Button size="sm" variant="ghost" onClick={() => setModal({ kind: 'archive', s: card })}>{card.status === 'archive' ? 'Arxivdan qaytarish' : 'Arxivlash'}</Button>
          </div>
          <b>Amaliyot tarixi</b>
          {card.placements.length === 0 ? <p className="u-muted">Hali amaliyot yo‘q.</p> : (
            <div className="card" style={{ padding: 0 }}>
              {card.placements.map((p) => (
                <div key={p.id} className="logrow" style={{ gridTemplateColumns: '1fr auto' }}>
                  <div className="logrow__body">
                    <div className="row-wrap"><Pill tone={p.status}>{STATUS_UZ[p.status]}</Pill><Pill tone="neutral">{HIRING_UZ[p.hiringStatus]}</Pill></div>
                    <span>{p.company?.name} · {fmtDate(p.startDate)} — {fmtDate(p.endDate)}</span>
                    <span className="u-muted u-small">Soat: {fmtHours(p.progress.approvedHours)} / {fmtHours(p.progress.plannedHours)} ({String(p.progress.completionPercent).replace('.', ',')}%)</span>
                  </div>
                  <div className="logrow__actions"><Button size="xs" variant="outline" onClick={() => { setCard(null); onOpenPlacement(p.id); }}>Ochish</Button></div>
                </div>
              ))}
            </div>
          )}
        </FormModal>
      )}
    </>
  );
};

export default Students;
