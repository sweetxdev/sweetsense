import { useState, useEffect } from 'react';
import { KeyRound, ShieldCheck, Copy, RefreshCw } from 'lucide-react';

export default function Settings() {
  const [apiKey, setApiKey] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const fetchApiKey = async () => {
    try {
      const res = await fetch('/api/admin/api-key', {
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
      setApiKey(data.apiKey);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchApiKey();
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(apiKey);
    alert('API Key kopyalandı!');
  };

  const handleRegenerate = async () => {
    if(!window.confirm('API Key yenilenirse mevcut C++ hile bağlantıları kopacaktır! Emin misiniz?')) return;
    try {
      const res = await fetch('/api/admin/regenerate-api-key', {
        method: 'POST',
        headers: { 'x-panel-token': localStorage.getItem('panel_token') }
      });
      const data = await res.json();
      if(data.success) {
        setApiKey(data.apiKey);
        alert('API Key başarıyla yenilendi!');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if(password !== confirmPassword) return alert('Şifreler uyuşmuyor!');
    if(password.length < 12) return alert('Şifre en az 12 karakter olmalı!');

    try {
      const res = await fetch('/api/admin/password', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'x-panel-token': localStorage.getItem('panel_token') 
        },
        body: JSON.stringify({ newPassword: password })
      });
      const data = await res.json();
      if(data.success) {
        localStorage.removeItem('panel_token');
        alert('Şifre değiştirildi. Güvenlik için yeniden giriş yapın.');
        window.location.href = '/login';
      } else {
        alert(data.error);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px' }}>
      
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
          <KeyRound color="var(--primary)" size={20} /> API GÜVENLİĞİ
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
          C++ istemcisinin kullandığı master API anahtarı. Bu anahtarı kimseyle paylaşmayın.
        </p>
        
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          <input type="text" className="cyber-input" value={apiKey} readOnly style={{ flex: 1, color: 'var(--neon-green)' }} />
          <button className="cyber-btn outline" onClick={handleCopy} title="Kopyala">
            <Copy size={16} />
          </button>
        </div>

        <button className="cyber-btn danger" style={{ width: '100%' }} onClick={handleRegenerate}>
          <RefreshCw size={16} /> API KEY YENİLE (MEVCUT BAĞLANTILARI KESER)
        </button>
      </div>

      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
          <ShieldCheck color="var(--neon-blue)" size={20} /> ADMİN ŞİFRESİ
        </h3>
        
        <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="cyber-label">YENİ ŞİFRE</label>
            <input 
              type="password" 
              className="cyber-input" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="cyber-label">TEKRAR</label>
            <input 
              type="password" 
              className="cyber-input" 
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
            />
          </div>
          
          <button type="submit" className="cyber-btn" style={{ marginTop: '8px' }}>
            ŞİFREYİ GÜNCELLE
          </button>
        </form>
      </div>

    </div>
  );
}
