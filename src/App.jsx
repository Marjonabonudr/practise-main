import React, { useEffect, useState } from 'react';
import Login from './pages/Login/login';
import Dashboard from './pages/Dashboard/dashboard';
import Register from './pages/Register/register';
import Button from './components/ui/Button';

// Token ichidan rolni va muddatini xavfsiz o'qiydi (server baribir har so'rovda tekshiradi)
const readToken = () => {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (p.exp && p.exp * 1000 < Date.now()) {
      localStorage.clear();
      return null;
    }
    return { role: p.role, id: p.id };
  } catch {
    localStorage.clear();
    return null;
  }
};

function App() {
  const [auth, setAuth] = useState(readToken);
  const params = new URLSearchParams(window.location.search);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  // Taklif havolasi: /register?token=...
  if (window.location.pathname === '/register' && params.get('token')) {
    return <Register token={params.get('token')} />;
  }

  const logout = () => {
    localStorage.clear();
    setAuth(null);
  };

  if (!auth) return <Login onLoginSuccess={() => setAuth(readToken())} />;
  if (auth.role === 'coordinator') return <Dashboard onLogout={logout} />;

  // Mentor va amaliyotchi kabinetlari keyingi bosqichda (backend API'lari tayyor)
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div className="card" style={{ maxWidth: 420, width: '100%', padding: '28px', textAlign: 'center' }}>
        <h2 style={{ marginBottom: 8 }}>
          {auth.role === 'mentor' ? 'Mentor kabineti' : 'Amaliyotchi kabineti'}
        </h2>
        <p className="u-muted" style={{ marginBottom: 20 }}>
          Bu kabinet ustida ish davom etmoqda.
        </p>
        <Button variant="primary" icon="logout" onClick={logout}>
          Chiqish
        </Button>
      </div>
    </div>
  );
}

export default App;
