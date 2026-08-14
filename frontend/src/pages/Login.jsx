import { useState } from 'react';
import { Shield } from 'lucide-react';

export default function Login({ setToken }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/panel/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('panel_token', data.token);
        setToken(data.token);
      } else {
        setError(data.error || 'Giriş başarısız.');
      }
    } catch (err) {
      setError('Sunucu bağlantı hatası.');
    }
  };

  return (
    <div className="login-shell">
      <div className="login-glow" />
      <div className="glass-panel login-card animate-fade-in">
        <div style={{ marginBottom: '30px', display: 'flex', justifyContent: 'center' }}>
          <Shield color="var(--primary)" size={48} />
        </div>
        <div className="eyebrow">SECURE CONTROL CENTER</div>
        <h2 style={{ marginBottom: '8px', fontSize: '24px' }}>
          SWEET<span style={{ color: 'var(--primary)' }}>SENSE</span>
        </h2>
        <p className="login-subtitle">Yönetim panelinize güvenli şekilde giriş yapın.</p>
        {error && <div style={{ color: 'var(--neon-red)', marginBottom: '16px', fontSize: '13px' }}>{error}</div>}
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="cyber-label">KULLANICI ADI</label>
            <input 
              type="text" 
              className="cyber-input" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required 
            />
          </div>
          <div>
            <label className="cyber-label">ŞİFRE</label>
            <input 
              type="password" 
              className="cyber-input" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required 
            />
          </div>
          <button type="submit" className="cyber-btn" style={{ marginTop: '10px' }}>
            SİSTEME GİRİŞ YAP
          </button>
        </form>
      </div>
    </div>
  );
}
