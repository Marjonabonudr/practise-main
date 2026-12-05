import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import Shell from '../components/layout/Shell';
import { ErrorBox, Loading } from '../lib/ui';

// Barcha rollar uchun yagona karkas: foydalanuvchini yuklaydi, o'qilmagan eslatmalar sonini yangilab turadi, hash-marshrutni boshqaradi
const RoleShell = ({ roleLabel, items, defaultKey, route, navigate, onLogout, renderPage, crumbs = {} }) => {
  const [me, setMe] = useState(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');

  const loadUnread = async () => {
    try { const r = await api.get('/notifications', { params: { unread: 1, active: 1, limit: 1 } }); setUnread(r.data.meta?.total || 0); } catch { /* eslatma soni muhim emas */ }
  };
  useEffect(() => {
    api.get('/users/me').then((r) => setMe(r.data.data)).catch((e) => setError(errMsg(e)));
    loadUnread();
    const t = setInterval(loadUnread, 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { loadUnread(); }, [route]);

  if (error) return <div className="page"><ErrorBox message={error} onRetry={() => window.location.reload()} /></div>;
  if (!me) return <Loading text="Yuklanmoqda… (server uyg‘onayotgan bo‘lsa 1 daqiqagacha kutish mumkin)" />;

  const [key = defaultKey, arg, sub] = (route || defaultKey).split('/');
  const activeKey = key === 'placement' ? (items.find((i) => i.parentOfPlacement)?.key || defaultKey) : key;
  const crumb = crumbs[key] || items.find((i) => i.key === key)?.label || 'Bosh ekran';
  const user = { name: me.fullName || me.email, roleLabel };

  return (
    <Shell items={items} activeKey={activeKey} onSelect={navigate} crumb={crumb} today={me.today} user={user} onLogout={onLogout} unread={unread}>
      {renderPage({ key, arg, sub, me, navigate, refreshUnread: loadUnread })}
    </Shell>
  );
};

export default RoleShell;
