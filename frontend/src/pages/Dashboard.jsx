import { useState, useEffect } from 'react';
import { Key, Users, Activity, Terminal } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState({ totalKeys: 0, activeSessions: 0, totalLogs: 0 });

  useEffect(() => {
    fetch('/api/stats', {
      headers: { 'x-panel-token': localStorage.getItem('panel_token') }
    })
      .then(res => res.json())
      .then(data => {
        if (data.error === 'Unauthorized') {
          localStorage.removeItem('panel_token');
          window.location.href = '/login';
          return;
        }
        setStats(data);
      })
      .catch(console.error);
  }, []);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '24px' }}>
      
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px' }}>
        <div style={{ background: 'rgba(99, 102, 241, 0.1)', padding: '16px', borderRadius: '12px' }}>
          <Key color="var(--primary)" size={32} />
        </div>
        <div>
          <p className="cyber-label">TOPLAM KEY</p>
          <h2 style={{ fontSize: '32px', margin: 0 }}>{stats.totalKeys}</h2>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px' }}>
        <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '16px', borderRadius: '12px' }}>
          <Activity color="var(--neon-green)" size={32} />
        </div>
        <div>
          <p className="cyber-label">AKTİF OTURUM</p>
          <h2 style={{ fontSize: '32px', margin: 0 }}>{stats.activeSessions}</h2>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px' }}>
        <div style={{ background: 'rgba(192, 132, 252, 0.1)', padding: '16px', borderRadius: '12px' }}>
          <Terminal color="var(--neon-purple)" size={32} />
        </div>
        <div>
          <p className="cyber-label">TOPLAM LOG</p>
          <h2 style={{ fontSize: '32px', margin: 0 }}>{stats.totalLogs}</h2>
        </div>
      </div>

    </div>
  );
}
