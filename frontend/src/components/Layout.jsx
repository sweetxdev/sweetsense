import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';

export default function Layout({ setToken }) {
  const location = useLocation();

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/': return 'DASHBOARD';
      case '/keys': return 'LİSANSLAR';
      case '/sessions': return 'AKTİF OTURUMLAR';
      case '/logs': return 'SİSTEM LOGLARI';
      case '/settings': return 'AYARLAR';
      default: return 'SWEETSENSE';
    }
  };

  return (
    <div className="app-container">
      <Sidebar setToken={setToken} />
      <main className="main-content">
        <div className="page-header animate-fade-in">
          <h1 className="page-title">
            <span style={{ color: 'var(--primary)' }}>&gt;</span> {getPageTitle()}
          </h1>
        </div>
        <div className="animate-fade-in" style={{ animationDelay: '0.1s' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
