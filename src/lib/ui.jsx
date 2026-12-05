import React, { useEffect, useState } from 'react';
import Icon from '../components/ui/Icon';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { TextField, SelectField, Checkbox } from '../components/ui/FormField';
import { errMsg } from '../api';

/* ---------- Toast (qisqa xabarlar) ---------- */
const listeners = new Set();
let toastId = 0;
export const toast = (message, kind = 'ok') => {
  toastId += 1;
  const t = { id: toastId, message, kind };
  listeners.forEach((fn) => fn(t));
};
export const ToastHost = () => {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const fn = (t) => {
      setItems((s) => [...s, t]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== t.id)), t.kind === 'error' ? 8000 : 4000);
    };
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind === 'error' ? 'toast--error' : t.kind === 'warn' ? 'toast--warn' : ''}`}>
          <span className="toast__icon"><Icon name={t.kind === 'ok' ? 'check' : 'alert'} size={16} /></span>
          <span className="toast__msg">{t.message}</span>
          <button type="button" className="toast__close" aria-label="Yopish" onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))}>
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};

/* ---------- Kichik ko'rinish komponentlari ---------- */
export const Pill = ({ tone = 'neutral', dot = true, children }) => (
  <span className={`pill ${dot ? 'pill--dot' : ''} pill--${tone}`}>{children}</span>
);

export const Progress = ({ percent = 0, small }) => {
  const pct = Math.min(100, Math.max(0, Number(percent) || 0));
  return (
    <div className="progress">
      <div className="progress__track"><div className="progress__fill" style={{ width: `${pct}%` }} /></div>
      <span className="progress__value">{String(pct).replace('.', ',')}%</span>
      {small ? null : null}
    </div>
  );
};

export const Empty = ({ icon = 'inbox', title, text }) => (
  <div className="empty">
    <div className="empty__icon"><Icon name={icon} size={20} /></div>
    <div className="empty__title">{title}</div>
    {text && <div className="empty__text">{text}</div>}
  </div>
);

export const Loading = ({ text = 'Yuklanmoqda…' }) => (
  <div className="u-center u-muted" style={{ padding: 28 }}>
    <span className="spinner" aria-hidden="true" /> <span style={{ marginLeft: 8 }}>{text}</span>
  </div>
);

export const ErrorBox = ({ message, onRetry }) =>
  message ? (
    <div className="alert alert--error" role="alert">
      <span className="alert__icon"><Icon name="alert" size={18} /></span>
      <span style={{ flex: 1 }}>{message}</span>
      {onRetry && <Button size="xs" variant="outline" onClick={onRetry}>Qayta urinish</Button>}
    </div>
  ) : null;

export const PageHead = ({ title, desc, actions }) => (
  <div className="page__head">
    <div>
      <h1 className="page__title">{title}</h1>
      {desc && <p className="page__desc">{desc}</p>}
    </div>
    {actions && <div className="page__actions">{actions}</div>}
  </div>
);

export const StatCard = ({ label, value, icon, tone = 'info' }) => (
  <div className={`card stat-card stat-card--${tone}`}>
    <div className="stat-card__top">
      <span className="u-eyebrow">{label}</span>
      <span className={`stat-card__icon stat-card__icon--${tone}`}><Icon name={icon} size={17} /></span>
    </div>
    <div className="stat-card__value u-num">{value}</div>
  </div>
);

export const Pager = ({ meta, onPage }) => {
  if (!meta || !meta.totalPages || meta.totalPages <= 1) return meta?.total ? <div className="pager u-muted u-small">Jami: {meta.total}</div> : null;
  return (
    <div className="pager">
      <span className="u-muted u-small">Jami: {meta.total} · Sahifa {meta.page} / {meta.totalPages}</span>
      <div className="u-row" style={{ gap: 8 }}>
        <Button size="sm" variant="outline" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Oldingi</Button>
        <Button size="sm" variant="outline" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Keyingi</Button>
      </div>
    </div>
  );
};

export const Tabs = ({ tabs, active, onChange }) => (
  <div className="tabs" role="tablist">
    {tabs.map(([key, label, count]) => (
      <button key={key} type="button" role="tab" aria-selected={active === key} className={`tabs__item ${active === key ? 'is-active' : ''}`} onClick={() => onChange(key)}>
        {label}{typeof count === 'number' && count > 0 ? <span className="tabs__count">{count}</span> : null}
      </button>
    ))}
  </div>
);

export const Kv = ({ label, children }) => (
  <div className="kv"><span className="kv__label">{label}</span><span className="kv__value">{children ?? '—'}</span></div>
);

/* ---------- FormModal: prompt()/confirm() o'rniga yagona dialog ----------
   fields: [{ name, label, type: text|email|date|number|textarea|select|checkbox, required, options, hint, placeholder, initial, showIf(values), step, min, max }]
   onSubmit(values) — muvaffaqiyatda parent modalni yopadi; xato bo'lsa dialog ichida ko'rsatiladi (409 versiya ziddiyati ham). */
export const FormModal = ({ title, description, fields = [], submitLabel = 'Saqlash', danger, wide, onSubmit, onClose, children }) => {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.initial ?? (f.type === 'checkbox' ? false : '')])));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));
  const visible = fields.filter((f) => !f.showIf || f.showIf(values));

  const submit = async (e) => {
    e.preventDefault();
    for (const f of visible) {
      if (f.required && (values[f.name] === '' || values[f.name] === null || values[f.name] === undefined)) {
        setError(`"${f.label}" maydonini to‘ldiring`);
        return;
      }
    }
    setError('');
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const renderField = (f) => {
    const common = { label: f.label, required: f.required, hint: f.hint };
    if (f.type === 'textarea') return <TextField {...common} as="textarea" rows={f.rows || 3} value={values[f.name]} onChange={(v) => set(f.name, v)} placeholder={f.placeholder} />;
    if (f.type === 'select') return <SelectField {...common} placeholder={f.placeholder ?? '— tanlang —'} value={values[f.name]} onChange={(v) => set(f.name, v)} options={f.options || []} />;
    if (f.type === 'checkbox') return <Checkbox label={f.label} checked={!!values[f.name]} onChange={(v) => set(f.name, v)} />;
    return <TextField {...common} type={f.type || 'text'} value={values[f.name]} onChange={(v) => set(f.name, v)} placeholder={f.placeholder} step={f.step} min={f.min} max={f.max} />;
  };

  return (
    <Modal
      open
      wide={wide}
      title={title}
      description={description}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy}>{submitLabel}</Button>
        </>
      }
    >
      {children}
      {visible.map((f) => <React.Fragment key={f.name}>{renderField(f)}</React.Fragment>)}
      {error && (
        <div className="alert alert--error" role="alert">
          <span className="alert__icon"><Icon name="alert" size={16} /></span>
          <span style={{ whiteSpace: 'pre-line' }}>{error}</span>
        </div>
      )}
    </Modal>
  );
};

/* Havola/matnni ko'rsatib, nusxalash tugmasi bilan (taklif va parol tiklash havolalari uchun) */
export const LinkModal = ({ title, description, link, onClose }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
      toast('Nusxalab bo‘lmadi — havolani qo‘lda belgilab nusxalang', 'warn');
    }
  };
  return (
    <Modal open title={title} description={description} onClose={onClose} footer={<Button variant="primary" onClick={onClose}>Yopish</Button>}>
      <textarea className="textarea" readOnly rows={4} value={link} onFocus={(e) => e.target.select()} aria-label="Havola" />
      <Button variant="outline" icon="copy" onClick={copy}>{copied ? 'Nusxalandi' : 'Havolani nusxalash'}</Button>
      <p className="u-muted u-small">Havolani o‘zingiz foydalanuvchiga yuboring (Telegram yoki email). U 72 soat amal qiladi va bir marta ishlatiladi.</p>
    </Modal>
  );
};
