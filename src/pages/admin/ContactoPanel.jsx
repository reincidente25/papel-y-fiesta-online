// src/pages/admin/ContactoPanel.jsx
// Datos de contacto del local (WhatsApp, email) editables.
import { useEffect, useState } from 'react';
import Loader from '../../components/common/Loader';
import { getTienda, saveTienda, TIENDA_DEFAULT } from '../../services/tiendaService';

const ContactoPanel = () => {
  const [form, setForm] = useState(TIENDA_DEFAULT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ok, setOk] = useState(false);

  useEffect(() => { getTienda().then(setForm).finally(() => setLoading(false)); }, []);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const guardar = async (e) => {
    e.preventDefault();
    setSaving(true); setOk(false);
    try { await saveTienda(form); setOk(true); setTimeout(() => setOk(false), 2500); }
    finally { setSaving(false); }
  };

  if (loading) return <Loader />;

  return (
    <form onSubmit={guardar} className="card" style={{ padding: 24, maxWidth: 560 }}>
      <h2 className="section-title" style={{ fontSize: '1.05rem', marginBottom: 6 }}>Datos de contacto del local</h2>
      <p className="hint" style={{ marginBottom: 16 }}>Se usan en el botón flotante de WhatsApp, el footer y el seguimiento de pedidos.</p>
      <div className="form-grid">
        <div className="field"><label>WhatsApp</label>
          <input className="input" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="+54 9 11 5606-0710" /></div>
        <div className="field"><label>Email</label>
          <input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="hola@papelyfiesta.com" /></div>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>El WhatsApp puede ir con símbolos (se limpian solos para el link). Incluí el código de país.</p>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        {ok && <span className="save-ok" style={{ alignSelf: 'center' }}>✓ Guardado</span>}
      </div>
    </form>
  );
};

export default ContactoPanel;
