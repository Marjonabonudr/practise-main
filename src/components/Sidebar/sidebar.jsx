import React from 'react';
import Icon from '../ui/Icon';
import './sidebar.css';

// Rolga mos universal yon menyu: items = [{ key, label, icon, count }]
const Sidebar = ({ items = [], activeKey, onSelect, user, onLogout, inDrawer = false, onNavigate }) => {
  const handleSelect = (key) => {
    onSelect?.(key);
    onNavigate?.();
  };
  const initial = (user?.name || user?.roleLabel || 'A').trim().charAt(0).toUpperCase();

  return (
    <aside className={`rail ${inDrawer ? 'rail--drawer' : ''}`} aria-label="Asosiy menyu">
      <div className="rail__brand">
        <div className="rail__mark" aria-hidden="true">A</div>
        <div className="rail__brand-text">
          <span className="rail__brand-name">Algoritm</span>
          <span className="rail__brand-sub">Amaliyot nazorati</span>
        </div>
      </div>

      <div className="rail__section">
        <span className="rail__section-label">{user?.roleLabel || 'Menyu'}</span>
        <nav className="rail__nav">
          {items.map((item) => {
            const active = activeKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`rail__item ${active ? 'is-active' : ''}`}
                onClick={() => handleSelect(item.key)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="rail__icon"><Icon name={item.icon} size={17} /></span>
                <span className="rail__label">{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && <span className="rail__count">{item.count}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rail__spacer" />

      <div className="rail__user">
        <div className="rail__avatar" aria-hidden="true">{initial}</div>
        <div className="rail__user-body">
          <span className="rail__user-name">{user?.name || user?.roleLabel}</span>
          <span className="rail__user-role">{user?.roleLabel}</span>
        </div>
        <button type="button" className="rail__logout" onClick={() => { onNavigate?.(); onLogout?.(); }} title="Chiqish" aria-label="Chiqish">
          <Icon name="logout" size={16} />
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
