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
    <form onSubmit={guardar} className="pagos-grid">
      <div className="card" style={{ padding: 24 }}>
        <h2 className="section-title" style={{ fontSize: '1.05rem', marginBottom: 6 }}>Datos de contacto</h2>
        <p className="hint" style={{ marginBottom: 16 }}>Botón flotante de WhatsApp, footer y seguimiento de pedidos.</p>
        <div className="field"><label>WhatsApp</label>
          <input className="input" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="+54 9 11 5606-0710" /></div>
        <div className="field"><label>Email</label>
          <input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="hola@papelyfiesta.com" /></div>
        <div className="field"><label>Instagram (URL)</label>
          <input className="input" value={form.instagram} onChange={(e) => set('instagram', e.target.value)} placeholder="https://instagram.com/papelyfiesta" /></div>
        <div className="field"><label>Facebook (URL)</label>
          <input className="input" value={form.facebook} onChange={(e) => set('facebook', e.target.value)} placeholder="https://facebook.com/papelyfiesta" /></div>
        <p className="hint" style={{ marginTop: 4 }}>Dejá una red vacía para ocultar su ícono. El WhatsApp puede ir con símbolos.</p>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <h2 className="section-title" style={{ fontSize: '1.05rem', marginBottom: 6 }}>Pie de página</h2>
        <p className="hint" style={{ marginBottom: 16 }}>Textos que se muestran en el footer de la tienda.</p>
        <div className="field"><label>Descripción</label>
          <textarea className="textarea" rows={2} value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} /></div>
        <div className="field"><label>Horarios</label>
          <input className="input" value={form.horarios} onChange={(e) => set('horarios', e.target.value)} placeholder="Lun a Vie 9 a 18 · Sáb 9 a 13" /></div>
        <div className="field"><label>Dirección / retiro</label>
          <input className="input" value={form.direccion} onChange={(e) => set('direccion', e.target.value)} placeholder="Av. Siempreviva 123, CABA" /></div>
        <div className="field"><label>Texto de envíos (franja superior)</label>
          <input className="input" value={form.envios} onChange={(e) => set('envios', e.target.value)} placeholder="Correo Argentino, cadetería en CABA o retiro en el local" /></div>
      </div>

      <div className="form-actions" style={{ gridColumn: '1 / -1' }}>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        {ok && <span className="save-ok" style={{ alignSelf: 'center' }}>✓ Guardado</span>}
      </div>
    </form>
  );
};

export default ContactoPanel;
