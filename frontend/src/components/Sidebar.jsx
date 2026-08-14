import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Key, Shield, Terminal, Settings, LogOut } from 'lucide-react';

export default function Sidebar({ setToken }) {
  const handleLogout = async () => {
    try {
      await fetch('/api/panel/logout', {
        method: 'POST',
        headers: { 'x-panel-token': localStorage.getItem('panel_token') }
      });
    } catch(e) {}
    localStorage.removeItem('panel_token');
    setToken(null);
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header" style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '18px', color: '#fff', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Shield color="var(--primary)" size={24} />
          <span>SWEET<span style={{ color: 'var(--primary)' }}>SENSE</span></span>
        </h2>
      </div>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
        <NavItem to="/" icon={<LayoutDashboard size={18} />} label="DASHBOARD" />
        <NavItem to="/keys" icon={<Key size={18} />} label="LİSANSLAR" />
        <NavItem to="/sessions" icon={<Shield size={18} />} label="AKTİF OTURUMLAR" />
        <NavItem to="/logs" icon={<Terminal size={18} />} label="SİSTEM LOGLARI" />
        <NavItem to="/settings" icon={<Settings size={18} />} label="AYARLAR" />
      </nav>

      <div className="sidebar-footer" style={{ marginTop: 'auto' }}>
        <button className="cyber-btn outline" style={{ width: '100%', borderColor: 'rgba(239, 68, 68, 0.4)', color: 'var(--neon-red)' }} onClick={handleLogout}>
          <LogOut size={16} /> ÇIKIŞ YAP
        </button>
      </div>
    </div>
  );
}

function NavItem({ to, icon, label }) {
  return (
    <NavLink 
      to={to} 
      style={({ isActive }) => ({
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 16px',
        borderRadius: '8px',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '13px',
        color: isActive ? '#fff' : 'var(--text-secondary)',
        background: isActive ? 'linear-gradient(90deg, rgba(99, 102, 241, 0.2), transparent)' : 'transparent',
        borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
        transition: 'all 0.2s ease',
        textDecoration: 'none'
      })}
    >
      {icon}
      {label}
    </NavLink>
  );
}
