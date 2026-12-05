import React from 'react';
import RoleShell from '../RoleShell';
import PlacementView from '../shared/PlacementView';
import ProblemsPanel from '../shared/Problems';
import Notifications from '../shared/Notifications';
import { PageHead } from '../../lib/ui';
import Dashboard from './Dashboard';
import Students from './Students';
import Companies from './Companies';
import Audit from './Audit';
import Settings from './Settings';

const ITEMS = [
  { key: 'dashboard', label: 'Boshqaruv paneli', icon: 'dashboard', parentOfPlacement: true },
  { key: 'students', label: 'O‘quvchilar', icon: 'graduation-cap' },
  { key: 'companies', label: 'Kompaniyalar', icon: 'building' },
  { key: 'problems', label: 'Muammolar', icon: 'alert' },
  { key: 'notifications', label: 'Eslatmalar', icon: 'bell' },
  { key: 'audit', label: 'Audit jurnali', icon: 'shield' },
  { key: 'settings', label: 'Sozlamalar', icon: 'settings' },
];

const CoordinatorApp = ({ route, navigate, onLogout }) => (
  <RoleShell roleLabel="Koordinator" items={ITEMS} defaultKey="dashboard" route={route} navigate={navigate} onLogout={onLogout} crumbs={{ placement: 'Amaliyot kartochkasi' }}
    renderPage={({ key, arg, sub, me, refreshUnread }) => {
      const openPlacement = (id, tab) => navigate(`placement/${id}${tab ? `/${tab}` : ''}`);
      if (key === 'placement') return <PlacementView key={arg} id={arg} role="coordinator" me={me} initialTab={sub || 'overview'} onBack={() => navigate('dashboard')} />;
      if (key === 'students') return <Students onOpenPlacement={openPlacement} />;
      if (key === 'companies') return <Companies onOpenPlacement={openPlacement} />;
      if (key === 'problems') return (<><PageHead title="Muammolar" desc="Ochiq muammolar va avtomatik yordam vazifalari" /><ProblemsPanel role="coordinator" me={me} /></>);
      if (key === 'notifications') return <Notifications onOpenPlacement={(id) => openPlacement(id)} onChanged={refreshUnread} />;
      if (key === 'audit') return <Audit />;
      if (key === 'settings') return <Settings />;
      return <Dashboard onOpenPlacement={openPlacement} />;
    }} />
);

export default CoordinatorApp;
