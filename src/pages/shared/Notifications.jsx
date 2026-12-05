import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { Empty, ErrorBox, Loading, PageHead, Pager, Pill, toast } from '../../lib/ui';
import { fmtDateTime } from '../../lib/format';

// Tizim ichidagi eslatmalar: o'qildi holati bor; shart bartaraf bo'lsa eslatma avtomatik "Yopilgan" bo'ladi
const Notifications = ({ onOpenPlacement, onChanged }) => {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('active'); // active | unread | all
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const params = { page, limit: 25 };
      if (filter === 'unread') params.unread = 1;
      if (filter === 'active') params.active = 1;
      const r = await api.get('/notifications', { params });
      setRows(r.data.data);
      setMeta(r.data.meta);
    } catch (e) {
      setError(errMsg(e));
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [page, filter]);

  const read = async (n) => {
    if (n.isRead) return;
    try { await api.put(`/notifications/${n.id}/read`); setRows((s) => s.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))); onChanged?.(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const readAll = async () => {
    try { await api.put('/notifications/read-all'); toast('Hammasi o‘qildi deb belgilandi'); load(); onChanged?.(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <>
      <PageHead title="Eslatmalar" desc="Muddatlar, kechikishlar va signallar. Shart bartaraf bo‘lsa eslatma avtomatik yopiladi."
        actions={<Button variant="outline" size="sm" onClick={readAll}>Hammasini o‘qilgan deb belgilash</Button>} />
      <div className="row-wrap">
        {[['active', 'Faol'], ['unread', 'O‘qilmagan'], ['all', 'Barchasi (yopilganlar bilan)']].map(([k, l]) => (
          <Button key={k} size="sm" variant={filter === k ? 'primary' : 'outline'} onClick={() => { setPage(1); setFilter(k); }}>{l}</Button>
        ))}
      </div>
      <ErrorBox message={error} onRetry={load} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty icon="bell" title="Eslatmalar yo‘q" /> : (
        <div className="card" style={{ padding: 0 }}>
          {rows.map((n) => (
            <div key={n.id} className={`notif ${!n.isRead ? 'is-unread' : ''} ${n.resolvedAt ? 'is-closed' : ''}`}>
              <div>
                <div className="notif__title">{n.title} {n.resolvedAt && <Pill tone="neutral" dot={false}>Yopilgan</Pill>}</div>
                <div>{n.message}</div>
                <div className="u-muted u-small">{fmtDateTime(n.createdAt)}</div>
              </div>
              <div className="logrow__actions">
                {n.placementId && onOpenPlacement && <Button size="xs" variant="outline" onClick={() => { read(n); onOpenPlacement(n.placementId); }}>Ochish</Button>}
                {!n.isRead && <Button size="xs" variant="ghost" onClick={() => read(n)}>O‘qildi</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Pager meta={meta} onPage={setPage} />
    </>
  );
};

export default Notifications;
