import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { Empty, ErrorBox, FormModal, Kv, LinkModal, Loading, PageHead, Pager, Pill, toast } from '../../lib/ui';
import { HIRING_UZ, STATUS_UZ, fmtDate } from '../../lib/format';

const companyFields = (c = {}) => [
  { name: 'name', label: 'Kompaniya nomi', required: true, initial: c.name || '' },
  { name: 'field', label: 'Faoliyat yo‘nalishi', required: true, initial: c.field || '' },
  { name: 'address', label: 'Manzil', required: true, initial: c.address || '' },
  { name: 'contact', label: 'Aloqa (telefon/email)', required: true, initial: c.contact || '' },
];

const Companies = ({ onOpenPlacement }) => {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('active');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [card, setCard] = useState(null);
  const [mentors, setMentors] = useState([]);

  const load = async () => {
    setError('');
    try {
      const r = await api.get('/companies', { params: { page, limit: 50, status } });
      setRows(r.data.data);
      setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [page, status]);

  const openCard = async (id) => {
    try {
      const [c, m] = await Promise.all([api.get(`/companies/${id}`), api.get('/users', { params: { role: 'mentor', companyId: id, limit: 100 } })]);
      setCard(c.data.data);
      setMentors(m.data.data);
    } catch (e) { toast(errMsg(e), 'error'); }
  };
  const refreshCard = () => { if (card) openCard(card.id); load(); };
  const resetLink = async (u) => {
    try { const r = await api.post(`/users/${u.id}/reset-link`); setModal({ kind: 'link', title: 'Parolni tiklash havolasi', description: u.email, link: r.data.data.resetLink }); } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <>
      <PageHead title="Kompaniyalar" desc="Hamkor kompaniyalar, mentorlar va amaliyot natijalari" actions={<Button variant="primary" icon="plus" onClick={() => setModal({ kind: 'create' })}>Kompaniya qo‘shish</Button>} />
      <div className="row-wrap">
        {[['active', 'Faol'], ['archive', 'Arxiv']].map(([k, l]) => <Button key={k} size="sm" variant={status === k ? 'primary' : 'outline'} onClick={() => { setPage(1); setStatus(k); }}>{l}</Button>)}
      </div>
      <ErrorBox message={error} onRetry={load} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty icon="building" title="Kompaniya yo‘q" /> : (
        <div className="card table-scroll" style={{ padding: 0 }}>
          <table className="dtable">
            <thead><tr><th>Nomi</th><th>Yo‘nalish</th><th>Manzil</th><th>Aloqa</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b></td><td>{c.field}</td><td>{c.address}</td><td>{c.contact}</td>
                  <td><Button size="xs" variant="outline" onClick={() => openCard(c.id)}>Kartochka</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />

      {modal?.kind === 'create' && <FormModal title="Yangi kompaniya" fields={companyFields()} onSubmit={async (v) => { await api.post('/companies', v); toast('Kompaniya qo‘shildi'); setModal(null); load(); }} onClose={() => setModal(null)} />}
      {modal?.kind === 'edit' && <FormModal title="Kompaniyani tahrirlash" fields={companyFields(modal.c)} onSubmit={async (v) => { await api.put(`/companies/${modal.c.id}`, { ...v, version: modal.c.version }); toast('Kompaniya yangilandi'); setModal(null); refreshCard(); }} onClose={() => setModal(null)} />}
      {modal?.kind === 'archive' && (
        <FormModal title={modal.c.status === 'archive' ? 'Arxivdan qaytarish' : 'Kompaniyani arxivlash'} description={modal.c.name} danger={modal.c.status !== 'archive'} submitLabel="Tasdiqlash"
          onSubmit={async () => { await api.put(`/companies/${modal.c.id}`, { status: modal.c.status === 'archive' ? 'active' : 'archive', version: modal.c.version }); toast('Holat yangilandi'); setModal(null); setCard(null); load(); }} onClose={() => setModal(null)}>
          <p>Faol amaliyoti bor kompaniyani arxivlab bo‘lmaydi. Tarix saqlanadi.</p>
        </FormModal>
      )}
      {modal?.kind === 'mentor' && (
        <FormModal title="Mentor taklif qilish" description={modal.c.name}
          fields={[{ name: 'fullName', label: 'F.I.Sh.', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Telefon (+998…)' }]}
          onSubmit={async (v) => {
            const r = await api.post('/users/invite', { role: 'mentor', companyId: modal.c.id, fullName: v.fullName, email: v.email, phone: v.phone || undefined });
            setModal({ kind: 'link', title: 'Mentor taklif havolasi', description: `${v.fullName} — ${v.email}`, link: r.data.data.inviteLink });
          }} onClose={() => setModal(null)} />
      )}
      {modal?.kind === 'mentorStatus' && (
        <FormModal title={modal.next === 'inactive' ? 'Mentorni faolsizlantirish' : 'Mentorni faollashtirish'} description={modal.m.fullName || modal.m.email} danger={modal.next === 'inactive'}
          fields={[{ name: 'reason', label: 'Sabab', type: 'textarea', rows: 2, required: true }]}
          onSubmit={async (v) => { await api.put(`/users/${modal.m.id}/status`, { status: modal.next, reason: v.reason, version: modal.m.version }); toast('Holat yangilandi'); setModal(null); refreshCard(); }} onClose={() => setModal(null)}>
          {modal.next === 'inactive' && modal.m.activePlacements > 0 && <div className="note note--warn">Mentorda {modal.m.activePlacements} ta faol amaliyot bor. Faolsizlantirgach, ularga yangi mentor biriktiring (amaliyot kartochkasidan).</div>}
        </FormModal>
      )}
      {modal?.kind === 'link' && <LinkModal title={modal.title} description={modal.description} link={modal.link} onClose={() => { setModal(null); refreshCard(); }} />}

      {card && (
        <FormModal wide title={card.name} description={card.field} submitLabel="Yopish" onSubmit={async () => setCard(null)} onClose={() => setCard(null)}>
          <div className="kv-grid"><Kv label="Manzil">{card.address}</Kv><Kv label="Aloqa">{card.contact}</Kv><Kv label="Holat">{card.status === 'active' ? 'Faol' : 'Arxiv'}</Kv></div>
          <div className="row-wrap">
            <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'edit', c: card })}>Tahrirlash</Button>
            <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'mentor', c: card })}>Mentor taklif qilish</Button>
            <Button size="sm" variant="ghost" onClick={() => setModal({ kind: 'archive', c: card })}>{card.status === 'archive' ? 'Arxivdan qaytarish' : 'Arxivlash'}</Button>
          </div>
          <b>Mentorlar</b>
          {mentors.length === 0 ? <p className="u-muted">Mentor yo‘q — taklif havolasi yarating.</p> : (
            <div className="card" style={{ padding: 0 }}>
              {mentors.map((m) => (
                <div key={m.id} className="logrow" style={{ gridTemplateColumns: '1fr auto' }}>
                  <div className="logrow__body">
                    <div className="row-wrap"><b>{m.fullName || m.email}</b><Pill tone={m.status === 'active' ? 'resolved' : 'terminated'}>{m.status === 'active' ? 'Faol' : 'Faolsiz'}</Pill></div>
                    <span className="u-muted u-small">{m.email}{m.phone ? ` · ${m.phone}` : ''} · faol biriktirishlar: {m.activePlacements ?? 0}</span>
                  </div>
                  <div className="logrow__actions">
                    <Button size="xs" variant="outline" onClick={() => resetLink(m)}>Parol tiklash</Button>
                    <Button size="xs" variant="outline" onClick={() => setModal({ kind: 'mentorStatus', m, next: m.status === 'active' ? 'inactive' : 'active' })}>{m.status === 'active' ? 'Faolsizlantirish' : 'Faollashtirish'}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <b>Amaliyotlar va yakuniy natijalar</b>
          {(card.placements || []).length === 0 ? <p className="u-muted">Hali amaliyot yo‘q.</p> : (
            <div className="card" style={{ padding: 0 }}>
              {card.placements.map((p) => (
                <div key={p.id} className="logrow" style={{ gridTemplateColumns: '1fr auto' }}>
                  <div className="logrow__body">
                    <div className="row-wrap"><b>{p.student?.fullName}</b><Pill tone={p.status}>{STATUS_UZ[p.status]}</Pill><Pill tone="neutral">{HIRING_UZ[p.hiringStatus]}</Pill></div>
                    <span className="u-muted u-small">{fmtDate(p.startDate)} — {fmtDate(p.endDate)}</span>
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

export default Companies;
