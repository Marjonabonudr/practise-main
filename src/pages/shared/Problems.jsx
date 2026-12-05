import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { Empty, ErrorBox, FormModal, Loading, Pager, Pill, toast } from '../../lib/ui';
import { ACTION_PILL, ACTION_UZ, fmtDate } from '../../lib/format';

// Muammo kartasi: tavsif, mas'ul, bajarish muddati, holat (Ochiq / Jarayonda / Hal qilindi) va natija.
// placement berilsa — shu amaliyotning muammolari va yangi muammo ochish; berilmasa — foydalanuvchiga tegishli barcha muammolar.
const ProblemsPanel = ({ placement, role, me }) => {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [edit, setEdit] = useState(null);
  const [creating, setCreating] = useState(false);
  const canCreate = placement && ['coordinator', 'mentor'].includes(role);

  const load = async () => {
    setError('');
    try {
      const params = { page, limit: 25 };
      if (placement) params.placementId = placement.id;
      if (status) params.status = status;
      const r = await api.get('/action-items', { params });
      setRows(r.data.data);
      setMeta(r.data.meta);
    } catch (e) {
      setError(errMsg(e));
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [page, status, placement?.id]);

  // Mas'ul bo'lishi mumkinlar: shu amaliyotning mentori, amaliyotchisi yoki koordinator (backend ham shuni tekshiradi)
  const respOptions = (p) => {
    const o = [];
    if (p?.mentor) o.push({ value: p.mentorId, label: `Mentor: ${p.mentor.fullName || p.mentor.email}` });
    if (p?.student?.userId) o.push({ value: p.student.userId, label: `Amaliyotchi: ${p.student.fullName}` });
    if (role === 'coordinator' && me?.id) o.push({ value: me.id, label: 'Koordinator (men)' });
    return o;
  };

  const create = async (v) => {
    await api.post('/action-items', { placementId: placement.id, description: v.description, responsibleId: v.responsibleId || null, dueDate: v.dueDate || null });
    toast('Muammo kartasi ochildi');
    setCreating(false);
    load();
  };
  const update = async (v) => {
    await api.put(`/action-items/${edit.id}`, {
      status: v.status, result: v.result || null, dueDate: v.dueDate || null, description: v.description,
      ...(edit.canChangeResponsible && placement ? { responsibleId: v.responsibleId || null } : {}), version: edit.version,
    });
    toast('Muammo yangilandi');
    setEdit(null);
    load();
  };

  return (
    <div className="stack">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <select className="select" style={{ maxWidth: 220 }} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} aria-label="Holat bo‘yicha filtr">
          <option value="">Barcha holatlar</option>
          {Object.entries(ACTION_UZ).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {canCreate && <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>Muammo ochish</Button>}
      </div>
      <ErrorBox message={error} onRetry={load} />
      {!rows ? <Loading /> : rows.length === 0 ? (
        <Empty icon="check" title="Muammolar yo‘q" text="Past baho (3 dan kam) bo‘lganda yordam vazifasi avtomatik ochiladi." />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          {rows.map((a) => (
            <div key={a.id} className="logrow" style={{ gridTemplateColumns: '1fr auto' }}>
              <div className="logrow__body">
                <div className="row-wrap">
                  <Pill tone={ACTION_PILL[a.status]}>{ACTION_UZ[a.status]}</Pill>
                  {a.source === 'auto_low_score' && <Pill tone="outline" dot={false}>Avtomatik: past baho</Pill>}
                  {a.placement?.student && !placement && <b>{a.placement.student.fullName}</b>}
                </div>
                <div>{a.description}</div>
                <div className="u-muted u-small">
                  Mas‘ul: {a.responsible ? (a.responsible.fullName || a.responsible.email) : '—'} · Muddat: {fmtDate(a.dueDate)}
                </div>
                {a.result && <div className="note note--ok"><b>Natija:</b> {a.result}</div>}
              </div>
              <div className="logrow__actions">
                <Button size="xs" variant="outline" onClick={() => setEdit({ ...a, canChangeResponsible: !!placement || role === 'coordinator' })}>Yangilash</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />

      {creating && (
        <FormModal
          title="Muammo kartasi"
          fields={[
            { name: 'description', label: 'Muammo tavsifi', type: 'textarea', required: true },
            { name: 'responsibleId', label: 'Mas‘ul', type: 'select', options: respOptions(placement), placeholder: '— belgilanmagan —' },
            { name: 'dueDate', label: 'Bajarish muddati', type: 'date' },
          ]}
          onSubmit={create}
          onClose={() => setCreating(false)}
        />
      )}
      {edit && (
        <FormModal
          title="Muammoni yangilash"
          description={edit.placement?.student?.fullName}
          fields={[
            { name: 'description', label: 'Tavsif', type: 'textarea', required: true, initial: edit.description },
            { name: 'status', label: 'Holat', type: 'select', required: true, placeholder: null, options: Object.entries(ACTION_UZ).map(([value, label]) => ({ value, label })), initial: edit.status },
            { name: 'result', label: 'Natija (Hal qilindi uchun majburiy)', type: 'textarea', rows: 2, initial: edit.result || '' },
            { name: 'dueDate', label: 'Bajarish muddati', type: 'date', initial: edit.dueDate || '' },
            ...(edit.canChangeResponsible && placement ? [{ name: 'responsibleId', label: 'Mas‘ul', type: 'select', options: respOptions(placement), placeholder: '— belgilanmagan —', initial: edit.responsibleId || '' }] : []),
          ]}
          onSubmit={update}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
};

export default ProblemsPanel;
