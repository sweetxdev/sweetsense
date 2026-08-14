import { useState, useEffect } from 'react';
import { ShieldAlert, Globe } from 'lucide-react';

export default function Sessions() {
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    fetch('/api/sessions', {
      headers: { 'x-panel-token': localStorage.getItem('panel_token') }
    })
      .then(res => res.json())
      .then(data => {
        if (data.error === 'Unauthorized') {
          localStorage.removeItem('panel_token');
          window.location.href = '/login';
          return;
        }
        setSessions(Array.isArray(data) ? data : []);
      })
      .catch(console.error);
  }, []);

  return (
    <div className="glass-panel cyber-table-container">
      <table className="cyber-table">
        <thead>
          <tr>
            <th>KEY</th>
            <th>HWID</th>
            <th>IP ADRESİ</th>
            <th>BAŞLANGIÇ</th>
            <th>SON AKTİVİTE</th>
          </tr>
        </thead>
        <tbody>
          {sessions.length === 0 ? (
            <tr>
              <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                <ShieldAlert size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
                <p>Aktif bağlantı bulunmuyor.</p>
              </td>
            </tr>
          ) : (
            sessions.map(s => (
              <tr key={s.id}>
                <td style={{ fontFamily: 'monospace', color: 'var(--neon-purple)' }}>{s.key_value}</td>
                <td style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-muted)' }}>{s.hwid}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Globe size={14} color="var(--neon-blue)" /> {s.ip_address}
                  </div>
                </td>
                <td style={{ fontSize: '12px' }}>{new Date(s.started_at).toLocaleString()}</td>
                <td style={{ fontSize: '12px' }}>{new Date(s.last_seen).toLocaleString()}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
