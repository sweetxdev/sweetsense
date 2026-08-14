import { useState, useEffect } from 'react';
import { Plus, Search, Trash2, Ban, RefreshCw, Clock, ShieldAlert, Cpu } from 'lucide-react';

export default function Keys() {
  const [keys, setKeys] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [newKeyData, setNewKeyData] = useState({ duration: 30, count: 1, note: '', product: 'spoofer' });

  const fetchKeys = async () => {
    try {
      const res = await fetch('/api/keys', {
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
      setKeys(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);

  const handleCreate = async () => {
    try {
      await fetch('/api/keys/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-panel-token': localStorage.getItem('panel_token')
        },
        body: JSON.stringify(newKeyData)
      });
      setShowModal(false);
      fetchKeys();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id) => {
    if(!window.confirm('Bu keyi silmek istediğinize emin misiniz?')) return;
    await fetch(`/api/keys/${id}`, {
      method: 'DELETE',
      headers: { 'x-panel-token': localStorage.getItem('panel_token') }
    });
    fetchKeys();
  };

  const handleBan = async (id) => {
    await fetch(`/api/keys/${id}/ban`, {
      method: 'PUT',
      headers: { 'x-panel-token': localStorage.getItem('panel_token') }
    });
    fetchKeys();
  };

  const handleResetHwid = async (id) => {
    await fetch(`/api/keys/${id}/reset-hwid`, {
      method: 'PUT',
      headers: { 'x-panel-token': localStorage.getItem('panel_token') }
    });
    fetchKeys();
  };

  const filteredKeys = keys
    .filter(k => selectedProduct === 'all' || (k.product || 'fivem') === selectedProduct)
    .filter(k => (k.key_value && k.key_value.toLowerCase().includes(search.toLowerCase())) || (k.note && k.note.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      {/* Product Categories Toolbar */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
        <button 
          className={`cyber-btn ${selectedProduct === 'all' ? '' : 'outline'}`}
          onClick={() => setSelectedProduct('all')}
          style={{ padding: '8px 18px', fontSize: '13px' }}
        >
          TÜM KEYLER ({keys.length})
        </button>
        <button 
          className={`cyber-btn ${selectedProduct === 'spoofer' ? '' : 'outline'}`}
          onClick={() => setSelectedProduct('spoofer')}
          style={{ padding: '8px 18px', fontSize: '13px', borderColor: 'var(--neon-orange)', color: selectedProduct === 'spoofer' ? '#fff' : 'var(--neon-orange)' }}
        >
          <Cpu size={15} style={{ marginRight: '6px' }} />
          SPOOFER KEYLERİ ({keys.filter(k => k.product === 'spoofer').length})
        </button>
        <button 
          className={`cyber-btn ${selectedProduct === 'fivem' ? '' : 'outline'}`}
          onClick={() => setSelectedProduct('fivem')}
          style={{ padding: '8px 18px', fontSize: '13px', borderColor: 'var(--neon-blue)', color: selectedProduct === 'fivem' ? '#fff' : 'var(--neon-blue)' }}
        >
          <ShieldAlert size={15} style={{ marginRight: '6px' }} />
          FIVEM CHEAT KEYLERİ ({keys.filter(k => (k.product || 'fivem') === 'fivem').length})
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div style={{ position: 'relative', width: '300px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '14px', color: 'var(--text-muted)' }} />
          <input 
            type="text" 
            className="cyber-input" 
            placeholder="Key veya Not Ara..." 
            style={{ paddingLeft: '40px' }}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button className="cyber-btn" onClick={() => setShowModal(true)}>
          <Plus size={18} /> YENİ KEY
        </button>
      </div>

      <div className="glass-panel cyber-table-container">
        <table className="cyber-table">
          <thead>
            <tr>
              <th>ÜRÜN / KATEGORİ</th>
              <th>KEY</th>
              <th>DURUM</th>
              <th>HWID</th>
              <th>NOT</th>
              <th>BİTİŞ</th>
              <th>İŞLEMLER</th>
            </tr>
          </thead>
          <tbody>
            {filteredKeys.map(k => (
              <tr key={k.id}>
                <td>
                  <span className={`badge ${k.product === 'spoofer' ? 'warning' : 'primary'}`} style={{ textTransform: 'uppercase', fontWeight: 600 }}>
                    {k.product === 'spoofer' ? '⚡ SWEET-SPOOF' : '🎮 FIVEM CHEAT'}
                  </span>
                </td>
                <td style={{ fontFamily: 'monospace', color: k.product === 'spoofer' ? 'var(--neon-orange)' : 'var(--neon-blue)' }}>{k.key_value}</td>
                <td>
                  <span className={`badge ${k.status === 'active' ? 'active' : k.status === 'banned' ? 'danger' : 'inactive'}`}>
                    {k.status}
                  </span>
                </td>
                <td style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-muted)' }}>
                  {k.hwid || 'YOK'}
                </td>
                <td>{k.note || '-'}</td>
                <td style={{ fontSize: '12px' }}>
                  {k.expires_at ? new Date(k.expires_at).toLocaleDateString() : 'LIFETIME'}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="cyber-btn outline" style={{ padding: '6px' }} title="HWID Sıfırla" onClick={() => handleResetHwid(k.id)}>
                      <RefreshCw size={14} />
                    </button>
                    <button className="cyber-btn outline" style={{ padding: '6px', color: 'var(--neon-orange)' }} title="Banla" onClick={() => handleBan(k.id)}>
                      <Ban size={14} />
                    </button>
                    <button className="cyber-btn outline danger" style={{ padding: '6px' }} title="Sil" onClick={() => handleDelete(k.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content">
            <h3 style={{ borderBottom: '1px solid var(--border)', paddingBottom: '16px' }}>YENİ KEY OLUŞTUR</h3>
            
            <div>
              <label className="cyber-label">ÜRÜN KATEGORİSİ</label>
              <select 
                className="cyber-input" 
                value={newKeyData.product} 
                onChange={e => setNewKeyData({...newKeyData, product: e.target.value})}
                style={{ background: '#11131f', color: '#fff' }}
              >
                <option value="spoofer">⚡ SWEET SPOOF PRO (Spoof Key)</option>
                <option value="fivem">🎮 FIVEM EXTERNAL CHEAT</option>
              </select>
            </div>

            <div>
              <label className="cyber-label">SÜRE (GÜN) [0 = LIFETIME]</label>
              <input type="number" className="cyber-input" value={newKeyData.duration} onChange={e => setNewKeyData({...newKeyData, duration: parseInt(e.target.value)})} />
            </div>
            <div>
              <label className="cyber-label">ADET</label>
              <input type="number" className="cyber-input" value={newKeyData.count} onChange={e => setNewKeyData({...newKeyData, count: parseInt(e.target.value)})} />
            </div>
            <div>
              <label className="cyber-label">NOT (OPSİYONEL)</label>
              <input type="text" className="cyber-input" placeholder="Müşteri adı vs." value={newKeyData.note} onChange={e => setNewKeyData({...newKeyData, note: e.target.value})} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
              <button className="cyber-btn outline" onClick={() => setShowModal(false)}>İPTAL</button>
              <button className="cyber-btn" onClick={handleCreate}>OLUŞTUR</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
