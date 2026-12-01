import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errMsg } from '../../api';
import Button from '../../components/ui/Button';
import Icon from '../../components/ui/Icon';
import { TextField, PasswordField } from '../../components/ui/FormField';
import './login.css';

const Login = ({ onLoginSuccess }) => {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'light');

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  };

  const toggleLang = () => {
    const next = i18n.language === 'uz' ? 'en' : 'uz';
    i18n.changeLanguage(next);
    localStorage.setItem('i18nLang', next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/users/login', { email, password });
      localStorage.setItem('token', data.token);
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
        <Button variant="ghost" size="sm" icon="globe" onClick={toggleLang}>
          {(i18n.language || 'uz').toUpperCase()}
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={theme === 'light' ? 'moon' : 'sun'}
          onClick={toggleTheme}
        >
          {theme === 'light' ? t('themeDark') : t('themeLight')}
        </Button>
      </div>

      <form className="card auth-card" onSubmit={handleSubmit}>
        <div className="auth-brand">
          <div className="auth-brand__mark" aria-hidden="true">A</div>
          <div>
            <span className="u-eyebrow">Amaliyot tizimi</span>
            <h1 className="auth-brand__title">{t('loginTitle')}</h1>
          </div>
        </div>

        <p className="auth-subtitle">{t('loginSubtitle')}</p>

        <div className="auth-fields">
          <TextField
            label={t('email')}
            type="email"
            icon="mail"
            required
            placeholder="name@company.uz"
            value={email}
            onChange={setEmail}
          />
          <PasswordField
            label={t('password')}
            required
            placeholder="••••••••"
            value={password}
            onChange={setPassword}
          />
        </div>

        {error && (
          <div className="alert alert--error" role="alert">
            <span className="alert__icon">
              <Icon name="alert" size={16} />
            </span>
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" variant="primary" size="lg" block loading={loading}>
          {loading ? t('loggingIn') : t('loginBtn')}
        </Button>
      </form>
    </div>
  );
};

export default Login;
