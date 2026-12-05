import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../Sidebar/Sidebar';
import Topbar from '../Topbar/Topbar';
import Dna3D from '../Dna3D/Dna3D';
import './Layout.css';
import { useAuth } from '../../App';

function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 700);
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem('la-nutria-theme') === 'dark');

  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('la-nutria-theme', theme);
  }, [darkMode]);

  return (
    <div className={`layout-container${sidebarOpen ? '' : ' sidebar-collapsed'}`}>
      <Dna3D />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} user={user} />
      {sidebarOpen && <div className="sidebar-backdrop" aria-hidden="true" />}
      <div className="main-wrapper">
        <Topbar
          onMenuClick={() => setSidebarOpen((open) => !open)}
          menuOpen={sidebarOpen}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((enabled) => !enabled)}
          user={user}
          onLogout={logout}
        />
        <div className="content-area">
          {/* Outlet es donde se cargarán tus páginas (Dashboard, Perfil, etc) */}
          <Outlet context={{ darkMode }} />
        </div>
      </div>
    </div>
  );
}

export default Layout;
