import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import { SelectField, TextField } from '../../components/ui/FormField';
import { ErrorBox, Loading, PageHead, toast } from '../../lib/ui';
import { WEEKDAY_FULL } from '../../lib/format';

// TZ 4: haftalik hisobot muddati standart juma 18:00; koordinator sozlaydi
const Settings = () => {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/settings').then((r) => setS(r.data.data)).catch((e) => setError(errMsg(e))); }, []);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api.put('/settings', { reportDeadlineDay: Number(s.reportDeadlineDay), reportDeadlineHour: Number(s.reportDeadlineHour), reportDeadlineMinute: Number(s.reportDeadlineMinute || 0) });
      setS(r.data.data);
      toast('Sozlamalar saqlandi');
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHead title="Sozlamalar" desc="Haftalik hisobot muddati (Asia/Tashkent vaqti)" />
      <ErrorBox message={error} />
      {!s ? <Loading /> : (
        <form className="card stack" onSubmit={save} style={{ maxWidth: 520 }}>
          <SelectField label="Hisobot muddati — hafta kuni" value={String(s.reportDeadlineDay)} onChange={(v) => setS({ ...s, reportDeadlineDay: v })} options={Object.entries(WEEKDAY_FULL).map(([value, label]) => ({ value, label }))} />
          <div className="modal__grid">
            <TextField label="Soat (0–23)" type="number" min="0" max="23" value={s.reportDeadlineHour} onChange={(v) => setS({ ...s, reportDeadlineHour: v })} />
            <TextField label="Daqiqa (0–59)" type="number" min="0" max="59" value={s.reportDeadlineMinute ?? 0} onChange={(v) => setS({ ...s, reportDeadlineMinute: v })} />
          </div>
          <p className="u-muted u-small">Amaliyotchi hisobotni shu muddatgacha yuboradi; o‘tgach amaliyotchi va koordinatorga eslatma chiqadi. Mentor bahosi keyingi dushanba 12:00 gacha kiritiladi (qat’iy). Bayram/ta’til haftalari uchun istisnoni amaliyot kartochkasidan bering.</p>
          <div><Button type="submit" variant="primary" loading={busy}>Saqlash</Button></div>
        </form>
      )}
    </>
  );
};

export default Settings;
