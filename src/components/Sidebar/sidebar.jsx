import React from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../ui/Icon';
import './sidebar.css';

const NAV_ITEMS = [
  { key: 'dashboard', labelKey: 'dashboard', icon: 'dashboard', countKey: 'placements' },
  { key: 'students', labelKey: 'students', icon: 'users', countKey: 'students' },
  { key: 'companies', labelKey: 'companies', icon: 'building', countKey: 'companies' },
  { key: 'problems', labelKey: 'problems', icon: 'alert', countKey: 'problems' },
];

const Sidebar = ({
  activeTab,
  setActiveTab,
  counts = {},
  onLogout,
  inDrawer = false,
  onNavigate,
}) => {
  const { t } = useTranslation();

  const handleSelect = (key) => {
    setActiveTab?.(key);
    onNavigate?.();
  };

  const handleLogoutClick = () => {
    onNavigate?.();
    if (onLogout) {
      onLogout();
    } else {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <aside className={`rail ${inDrawer ? 'rail--drawer' : ''}`} aria-label={t('navSection')}>
      <div className="rail__brand">
        <div className="rail__mark" aria-hidden="true">A</div>
        <div className="rail__brand-text">
          <span className="rail__brand-name">{t('brandName')}</span>
          <span className="rail__brand-sub">{t('brandSub')}</span>
        </div>
      </div>

      <div className="rail__section">
        <span className="rail__section-label">{t('navSection')}</span>
        <nav className="rail__nav">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            const count = counts[item.countKey];
            return (
              <button
                key={item.key}
                type="button"
                className={`rail__item ${active ? 'is-active' : ''}`}
                onClick={() => handleSelect(item.key)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="rail__icon">
                  <Icon name={item.icon} size={17} />
                </span>
                <span className="rail__label">{t(item.labelKey)}</span>
                {typeof count === 'number' && (
                  <span className="rail__count">{count}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rail__spacer" />

      <div className="rail__status">
        <span className="rail__status-dot" />
        <span>{t('statusLive')}</span>
      </div>

      <div className="rail__user">
        <div className="rail__avatar" aria-hidden="true">K</div>
        <div className="rail__user-body">
          <span className="rail__user-name">{t('roleCoordinator')}</span>
          <span className="rail__user-role">Algoritm</span>
        </div>
        <button
          type="button"
          className="rail__logout"
          onClick={handleLogoutClick}
          title={t('logout')}
          aria-label={t('logout')}
        >
          <Icon name="logout" size={16} />
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
