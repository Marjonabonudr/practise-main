import React, { useEffect, useState } from 'react';
import api, { clearToken, getToken } from './api';
import Login from './pages/Login/login';
import Register from './pages/Register/register';
import ResetPassword from './pages/Register/reset';
import CoordinatorApp from './pages/coordinator/CoordinatorApp';
import MentorApp from './pages/mentor/MentorApp';
import InternApp from './pages/intern/InternApp';
import { Loading, ToastHost } from './lib/ui';

const readRoute = () => window.location.hash.replace(/^#\/?/, '');

// Ochiq ro'yxatdan o'tish yo'q: /register faqat koordinator bergan taklif tokeni bilan ishlaydi
export default function App() {
  const [role, setRole] = useState(null);       // null = hali aniqlanmagan
  const [booting, setBooting] = useState(!!getToken());
  const [route, setRoute] = useState(readRoute());

  useEffect(() => {
    const saved = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Token bor bo'lsa, rolni serverdan olamiz (rol brauzerda saqlanmaydi, soxtalashtirib bo'lmaydi)
  useEffect(() => {
    if (!getToken()) return;
    api.get('/users/me')
      .then((r) => setRole(r.data.data.role))
      .catch(() => { /* 401 bo'lsa api.js tokenni tozalab qayta yuklaydi */ })
      .finally(() => setBooting(false));
  }, []);

  const logout = () => { clearToken(); setRole(null); window.location.hash = ''; };
  const navigate = (path) => { window.location.hash = `#/${path}`; };
  const onLoginSuccess = () => {
    setBooting(true);
    api.get('/users/me').then((r) => { setRole(r.data.data.role); window.location.hash = ''; }).finally(() => setBooting(false));
  };

  const params = new URLSearchParams(window.location.search);
  const inviteToken = window.location.pathname.startsWith('/register') ? params.get('token') : null;
  const resetToken = window.location.pathname.startsWith('/reset-password') ? params.get('token') : null;

  let page;
  if (inviteToken) page = <Register token={inviteToken} />;
  else if (resetToken) page = <ResetPassword token={resetToken} />;
  else if (booting) page = <Loading text="Yuklanmoqda… (server uyg‘onayotgan bo‘lsa 1 daqiqagacha kutish mumkin)" />;
  else if (!getToken() || !role) page = <Login onLoginSuccess={onLoginSuccess} />;
  else if (role === 'coordinator') page = <CoordinatorApp route={route} navigate={navigate} onLogout={logout} />;
  else if (role === 'mentor') page = <MentorApp route={route} navigate={navigate} onLogout={logout} />;
  else page = <InternApp route={route} navigate={navigate} onLogout={logout} />;

  return (
    <>
      {page}
      <ToastHost />
    </>
  );
}
