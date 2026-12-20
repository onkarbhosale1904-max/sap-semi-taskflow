import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, CheckSquare, Users, Building2, FileBarChart,
  Bell, ShieldCheck, UserCircle, Sun, Moon, LogOut, Menu, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../services/api';
import sapSemiLogo from '../sap-semi-logo.png';

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const data = await apiRequest('/notifications');
        if (active) setUnreadCount(data.unreadCount || 0);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 30000);
    return () => { active = false; clearInterval(id); };
  }, []);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'Supervisor', 'Employee'] },
    { to: '/tasks', label: 'Daily Tasks', icon: CheckSquare, roles: ['Admin', 'Supervisor', 'Employee'] },
    { to: '/employees', label: 'Employees', icon: Users, roles: ['Admin', 'Supervisor'] },
    { to: '/departments', label: 'Departments', icon: Building2, roles: ['Admin'] },
    { to: '/reports', label: 'Reports & Export', icon: FileBarChart, roles: ['Admin', 'Supervisor'] },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount, roles: ['Admin', 'Supervisor', 'Employee'] },
    { to: '/audit', label: 'Audit Logs', icon: ShieldCheck, roles: ['Admin'] },
    { to: '/profile', label: 'My Profile', icon: UserCircle, roles: ['Admin', 'Supervisor', 'Employee'] }
  ].filter((item) => item.roles.includes(user?.role));

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img
            src={sapSemiLogo}
            alt="SAP SEMI"
            style={{
              height: 38,
              width: 'auto',
              borderRadius: 6,
              objectFit: 'contain',
              display: 'block',
              flexShrink: 0,
            }}
          />
          <div>
            <div className="brand-title">SAP SEMI</div>
            <div className="brand-sub">TaskFlow Operations</div>
          </div>
          <button
            className="mobile-menu-btn"
            style={{ marginLeft: 'auto', color: '#fff' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontWeight: 700, color: '#f8fafc' }}>{user?.full_name}</div>
          <div>{user?.role} · {user?.employee_code}</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
              <Menu size={22} />
            </button>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              SAP SEMI — Daily Task Management
            </div>
          </div>
          <div className="topbar-right">
            <button className="btn btn-sm" onClick={toggleTheme} title="Toggle Light/Dark Mode">
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <button className="btn btn-sm" onClick={logout}>
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
