import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import Drawer from '../Sidebar/Drawer';
import './header.css';

const TAB_KEYS = {
  dashboard: 'dashboard',
  students: 'students',
  companies: 'companies',
  problems: 'problems',
};

const Header = ({ activeTab = 'dashboard', setActiveTab, counts, onLogout }) => {
  const { t, i18n } = useTranslation();
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [todayDate] = useState(() => new Date());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const toggleLang = () => {
    const next = i18n.language === 'uz' ? 'en' : 'uz';
    i18n.changeLanguage(next);
    localStorage.setItem('i18nLang', next);
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      localStorage.clear();
      window.location.reload();
    }
  };

  const today = todayDate.toLocaleDateString(i18n.language === 'en' ? 'en-GB' : 'uz-UZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <>
      <header className="topbar">
        <button
          type="button"
          className="topbar__menu"
          onClick={() => setDrawerOpen(true)}
          aria-label="Menyuni ochish"
        >
          <Icon name="menu" size={18} />
        </button>

        <div className="crumbs">
          <span>{t('brandName')}</span>
          <span className="crumbs__sep">/</span>
          <span className="crumbs__current">{t(TAB_KEYS[activeTab] || 'dashboard')}</span>
        </div>

        <div className="topbar__spacer" />

        <span className="topbar__date">{today}</span>
        <span className="topbar__divider" />

        <div className="topbar__actions">
          <Button
            variant="ghost"
            size="sm"
            icon="globe"
            onClick={toggleLang}
            title="Tilni almashtirish"
          >
            {(i18n.language || 'uz').toUpperCase()}
          </Button>

          <Button
            variant="outline"
            size="sm"
            icon={theme === 'light' ? 'moon' : 'sun'}
            onClick={toggleTheme}
            title={t('themeToggle')}
          >
            <span className="topbar__btn-label">
              {theme === 'light' ? t('themeDark') : t('themeLight')}
            </span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            icon="logout"
            onClick={handleLogout}
          >
            <span className="topbar__btn-label">{t('logout')}</span>
          </Button>
        </div>
      </header>

      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        counts={counts}
        onLogout={handleLogout}
      />
    </>
  );
};

export default Header;
