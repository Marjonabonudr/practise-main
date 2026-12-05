import React, { useEffect, useState } from 'react';
import Button from '../ui/Button';
import Icon from '../ui/Icon';
import Drawer from '../Sidebar/Drawer';
import { fmtDate } from '../../lib/format';
import './header.css';

// Sana serverdan keladi (Asia/Tashkent) — brauzer vaqti/vaqt mintaqasiga bog'liq emas.
// Brauzer xotirasi faqat interfeys sozlamasi (mavzu) uchun ishlatiladi.
const Header = ({ crumb, today, items, activeKey, onSelect, user, onLogout, unread = 0, onBell }) => {
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  return (
    <>
      <header className="topbar">
        <button type="button" className="topbar__menu" onClick={() => setDrawerOpen(true)} aria-label="Menyuni ochish">
          <Icon name="menu" size={18} />
        </button>

        <div className="crumbs">
          <span>Algoritm</span>
          <span className="crumbs__sep">/</span>
          <span className="crumbs__current">{crumb}</span>
        </div>

        <div className="topbar__spacer" />

        {today && <span className="topbar__date">{fmtDate(today)}</span>}
        <span className="topbar__divider" />

        <div className="topbar__actions">
          <Button variant="ghost" size="sm" icon="bell" onClick={onBell} title="Eslatmalar" aria-label={`Eslatmalar${unread ? `: ${unread} ta o‘qilmagan` : ''}`}>
            {unread > 0 ? <span className="pill pill--accent" style={{ padding: '0 7px' }}>{unread}</span> : null}
          </Button>
          <Button variant="outline" size="sm" icon={theme === 'light' ? 'moon' : 'sun'} onClick={() => setTheme((p) => (p === 'light' ? 'dark' : 'light'))} title="Mavzu">
            <span className="topbar__btn-label">{theme === 'light' ? 'Tungi' : 'Kunduzgi'}</span>
          </Button>
          <Button variant="outline" size="sm" icon="logout" onClick={onLogout}>
            <span className="topbar__btn-label">Chiqish</span>
          </Button>
        </div>
      </header>

      <Drawer isOpen={isDrawerOpen} onClose={() => setDrawerOpen(false)} items={items} activeKey={activeKey} onSelect={onSelect} user={user} onLogout={onLogout} />
    </>
  );
};

export default Header;
