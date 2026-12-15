import React, { useEffect, useState } from 'react';
import api, { errMsg, setToken } from '../../api';
import Button from '../../components/ui/Button';
import Icon from '../../components/ui/Icon';
import { TextField, PasswordField } from '../../components/ui/FormField';
import './login.css';

// Faqat o'zbek lotin interfeysi (TZ 1). Ochiq ro'yxatdan o'tish yo'q: akkaunt faqat taklif havolasi orqali ochiladi.
const Login = ({ onLoginSuccess }) => {
  // Ro'yxatdan o'tgandan keyin /?email=... bilan keladi: yangi akkaunt emailini oldindan to'ldiramiz (saqlanmaydi)
  const [email, setEmail] = useState(() => new URLSearchParams(window.location.search).get('email') || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (window.location.search.includes('email=')) window.history.replaceState({}, '', '/'); // email manzil satrida qolmasin
  }, []);
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'light');

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/users/login', { email: email.trim(), password });
      setToken(data.token);
      onLoginSuccess();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-topbar">
        <Button variant="outline" size="sm" icon={theme === 'light' ? 'moon' : 'sun'} onClick={toggleTheme}>
          {theme === 'light' ? 'Tungi' : 'Kunduzgi'}
        </Button>
      </div>

      <form className="card auth-card" onSubmit={handleSubmit}>
        <div className="auth-brand">
          <div className="auth-brand__mark" aria-hidden="true">A</div>
          <div>
            <span className="u-eyebrow">Amaliyot tizimi</span>
            <h1 className="auth-brand__title">Tizimga kirish</h1>
          </div>
        </div>

        <p className="auth-subtitle">Email va parolingizni kiriting. Akkaunt yo‘qmi yoki parolni unutdingizmi? Koordinatordan havola so‘rang.</p>

        <div className="auth-fields">
          <TextField label="Email" type="email" icon="mail" required placeholder="name@company.uz" value={email} onChange={setEmail} autoComplete="username" />
          <PasswordField label="Parol" required placeholder="••••••••" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>

        {error && (
          <div className="alert alert--error" role="alert">
            <span className="alert__icon"><Icon name="alert" size={16} /></span>
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" variant="primary" size="lg" block loading={loading}>
          {loading ? 'Kirilmoqda…' : 'Kirish'}
        </Button>
      </form>
    </div>
  );
};

export default Login;
