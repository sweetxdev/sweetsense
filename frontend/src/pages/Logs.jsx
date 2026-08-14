import { useState, useEffect } from 'react';
import { Trash2 } from 'lucide-react';

export default function Logs() {
  const [logs, setLogs] = useState([]);

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/logs?limit=200', {
        headers: { 'x-panel-token': localStorage.getItem('panel_token') }
      });
      const data = await res.json();
      if (data.error) {
        if (data.error === 'Unauthorized') {
          localStorage.removeItem('panel_token');
          window.location.href = '/login';
        }
        return;
      }
      setLogs(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleClear = async () => {
    if(!window.confirm('Tüm logları silmek istediğinize emin misiniz?')) return;
    await fetch('/api/logs', {
      method: 'DELETE',
      headers: { 'x-panel-token': localStorage.getItem('panel_token') }
    });
    fetchLogs();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
        <button className="cyber-btn danger" onClick={handleClear}>
          <Trash2 size={16} /> LOGLARI TEMİZLE
        </button>
      </div>
      
      <div className="glass-panel cyber-table-container">
        <table className="cyber-table">
          <thead>
            <tr>
              <th>TARİH</th>
              <th>İŞLEM</th>
              <th>KEY</th>
              <th>IP / HWID</th>
              <th>DURUM</th>
              <th>DETAY</th>
            </tr>
          </thead>
          <tbody>
            {logs.map(log => (
              <tr key={log.id}>
                <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(log.created_at).toLocaleString()}</td>
                <td style={{ fontWeight: 600 }}>{log.action}</td>
                <td style={{ fontFamily: 'monospace', color: 'var(--neon-blue)', fontSize: '12px' }}>{log.key_value || '-'}</td>
                <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  <div>{log.ip_address}</div>
                  <div style={{ opacity: 0.6 }}>{log.hwid}</div>
                </td>
                <td>
                  <span className={`badge ${log.status === 'success' ? 'active' : 'danger'}`}>
                    {log.status}
                  </span>
                </td>
                <td style={{ fontSize: '12px' }}>{log.message || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
