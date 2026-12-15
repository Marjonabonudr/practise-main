import React, { useState } from 'react';
import api, { clearToken, errMsg, getToken } from '../../api';
import Button from '../../components/ui/Button';
import Icon from '../../components/ui/Icon';
import { PasswordField } from '../../components/ui/FormField';
import '../Login/login.css';

// Taklif tokeni ichidagi emailni faqat KO'RSATISH uchun o'qiymiz (kimning akkaunti ochilayotgani ko'rinsin).
// Imzo serverda tekshiriladi; bu yerda hech narsa ishonib qo'yilmaydi.
const emailFromToken = (token) => {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(b64)))).email || '';
  } catch {
    return '';
  }
};

// Taklif havolasi orqali parol o'rnatish (rol va email tokenning ichida, foydalanuvchi o'zgartira olmaydi)
export default function Register({ token }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hadSession] = useState(() => !!getToken()); // shu brauzerda boshqa akkaunt ochiq edimi
  const [inviteEmail] = useState(() => emailFromToken(token));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Parol kamida 8 belgidan iborat bo‘lsin');
    if (password !== again) return setError('Parollar mos kelmadi');
    setBusy(true);
    try {
      await api.post('/users/register', { token, password });
      clearToken();
      setDone(true);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="auth-brand">
          <div className="auth-brand__mark" aria-hidden="true">A</div>
          <div>
            <span className="u-eyebrow">Taklif orqali kirish</span>
            <h1 className="auth-brand__title">Akkauntni faollashtirish</h1>
          </div>
        </div>

        {!done && hadSession && (
          <div className="alert alert--warn" role="status">
            <span className="alert__icon"><Icon name="info" size={16} /></span>
            <span>Bu brauzerda boshqa akkaunt ochiq. Saqlagach u tizimdan chiqariladi va yangi akkaunt bilan kirasiz.</span>
          </div>
        )}

        {inviteEmail && (
          <div className="note">
            Akkaunt emaili: <b>{inviteEmail}</b>
          </div>
        )}

        {done ? (
          <>
            <div className="alert alert--info">
              <span className="alert__icon">
                <Icon name="check-circle" size={18} />
              </span>
              <span>Akkaunt yaratildi. {inviteEmail ? <>Kirish sahifasida <b>{inviteEmail}</b> va yangi parolingizni kiriting.</> : 'Endi tizimga kirishingiz mumkin.'}</span>
            </div>
            <Button
              variant="primary"
              size="lg"
              block
              iconRight="arrow-right"
              onClick={() => {
                window.location.href = inviteEmail ? `/?email=${encodeURIComponent(inviteEmail)}` : '/';
              }}
            >
              Kirish sahifasiga o‘tish
            </Button>
          </>
        ) : (
          <form onSubmit={submit} className="auth-fields">
            <PasswordField
              label="Yangi parol (kamida 8 belgi)"
              placeholder="••••••••"
              required
              value={password}
              onChange={setPassword}
            />
            <PasswordField
              label="Parolni takrorlang"
              placeholder="••••••••"
              required
              value={again}
              onChange={setAgain}
            />

            {error && (
              <div className="alert alert--error" role="alert">
                <span className="alert__icon">
                  <Icon name="alert" size={16} />
                </span>
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" block loading={busy}>
              {busy ? 'Saqlanmoqda...' : 'Akkaunt yaratish'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
