import { Routes, Route, Navigate, NavLink, useNavigate, Outlet } from 'react-router-dom';
import { session } from './api';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import PatientDetail from './pages/PatientDetail';
import Staff from './pages/Staff';
import Images from './pages/Images';
import Reports from './pages/Reports';
import Billing from './pages/Billing';
import Audit from './pages/Audit';

const NAV = [
  { to: '/', label: 'Dashboard', roles: null, end: true },
  { to: '/patients', label: 'Patients', roles: null },
  { to: '/images', label: 'Images', roles: ['admin', 'doctor', 'radiologist'] },
  { to: '/reports', label: 'Reports', roles: ['admin', 'doctor', 'radiologist'] },
  { to: '/billing', label: 'Billing', roles: ['admin', 'doctor', 'finance'] },
  { to: '/staff', label: 'Staff', roles: null },
  { to: '/audit', label: 'Audit log', roles: ['admin'] },
];

function Shell() {
  const s = session.get(); const nav = useNavigate();
  if (!s) return <Navigate to="/login" replace />;
  const { role, username } = s.user;
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><span className="logo" aria-hidden="true">✚</span><div><b>ABC Healthcare</b><small>Image Management System</small></div></div>
        <nav aria-label="Main navigation">{NAV.filter((n) => !n.roles || n.roles.includes(role)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>
        ))}</nav>
        <div className="who">
          <div className="avatar" aria-hidden="true">{username.slice(0, 1).toUpperCase()}</div>
          <div className="who-info"><b>{username}</b><small className="role">{role}</small></div>
          <button className="signout" title="Sign out" aria-label="Sign out" onClick={() => { session.clear(); nav('/login'); }}>↪</button>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}

const Guard = ({ roles, children }) => {
  const s = session.get();
  return roles && !roles.includes(s?.user.role) ? <div className="alert">Your role does not have access to this page.</div> : children;
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="patients" element={<Patients />} />
        <Route path="patients/:id" element={<PatientDetail />} />
        <Route path="staff" element={<Staff />} />
        <Route path="images" element={<Guard roles={['admin', 'doctor', 'radiologist']}><Images /></Guard>} />
        <Route path="reports" element={<Guard roles={['admin', 'doctor', 'radiologist']}><Reports /></Guard>} />
        <Route path="billing" element={<Guard roles={['admin', 'doctor', 'finance']}><Billing /></Guard>} />
        <Route path="audit" element={<Guard roles={['admin']}><Audit /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
