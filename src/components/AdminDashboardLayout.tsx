import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { terminateSession } from '../utils/authSession';
import './AdminDashboardLayout.scss';

export const AdminDashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="admin-dashboard-shell">
      <aside className={`admin-sidebar${collapsed ? ' collapsed' : ''}`}>
        <div className="admin-brand">{collapsed ? 'PFA' : 'PIONEERS FOOTBALL ACADEMY'}</div>
        <nav className="admin-nav">
          <button onClick={() => navigate('/dashboard')}>Players Roster</button>
          <button onClick={() => navigate('/matches/dashboard')}>Match Fixtures</button>
          <button onClick={() => navigate('/attendance')}>Attendance</button>
          <button onClick={() => navigate('/finance/ledger')}>Finances</button>
          <button onClick={() => navigate('/settings')}>Settings</button>
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-header">
          <button onClick={() => setCollapsed(!collapsed)}>{collapsed ? '▶' : '◀'}</button>
          <div className="admin-user">
            <div>Academy Administrator</div>
            <button onClick={async () => {
              await terminateSession({ callBackend: true, redirectToLogin: false });
              navigate('/login');
            }}>
              Logout
            </button>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
};
