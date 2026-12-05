import React from 'react';
import Sidebar from '../Sidebar/sidebar';
import Header from '../Header/header';

// Barcha rollar uchun umumiy karkas: yon menyu + yuqori panel + sahifa
const Shell = ({ items, activeKey, onSelect, crumb, today, user, onLogout, unread, children }) => (
  <div className="shell">
    <Sidebar items={items} activeKey={activeKey} onSelect={onSelect} user={user} onLogout={onLogout} />
    <div className="shell__main">
      <Header crumb={crumb} today={today} items={items} activeKey={activeKey} onSelect={onSelect} user={user} onLogout={onLogout} unread={unread} onBell={() => onSelect('notifications')} />
      <main className="page">{children}</main>
    </div>
  </div>
);

export default Shell;
