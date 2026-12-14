// src/pages/admin/HomeSettings.jsx
// Edición de la portada (hero): imagen principal y textos.
import { Fragment, useEffect, useRef, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Loader from '../../components/common/Loader';
import { getHome, saveHome, HOME_DEFAULT } from '../../services/homeService';
import { uploadImage } from '../../services/storageService';

const HomeSettings = ({ embedded = false }) => {
  const [form, setForm] = useState(HOME_DEFAULT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [ok, setOk] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => { getHome().then(setForm).finally(() => setLoading(false)); }, []);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendo(true);
    try { set('heroImagen', await uploadImage(file, 'landing')); }
    finally { setSubiendo(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const guardar = async (e) => {
    e.preventDefault();
    setSaving(true); setOk(false);
    try { await saveHome(form); setOk(true); setTimeout(() => setOk(false), 2500); }
    finally { setSaving(false); }
  };

  if (loading) return <Loader />;

  const Wrap = embedded ? Fragment : AdminLayout;
  const wrapProps = embedded ? {} : { title: 'Portada' };

  return (
    <Wrap {...wrapProps}>
      <form onSubmit={guardar} className="pagos-grid">
        {/* Imagen principal */}
        <div className="card" style={{ padding: 24 }}>
          <h2 className="section-title" style={{ fontSize: '1.05rem', marginBottom: 6 }}>Imagen principal del hero</h2>
          <p className="hint" style={{ marginBottom: 14 }}>Es la foto grande de la portada. Recomendado: horizontal, buena resolución.</p>

          <div className="hero-prev" style={form.heroImagen ? { backgroundImage: `linear-gradient(rgba(20,16,10,.45),rgba(20,16,10,.5)), url(${form.heroImagen})` } : undefined}>
            {!form.heroImagen && <span className="muted">Sin imagen (se usa el fondo lila)</span>}
          </div>

          <div className="row gap-8" style={{ marginTop: 12 }}>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
            <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()} disabled={subiendo}>
              {subiendo ? 'Subiendo…' : '⬆️ Subir imagen'}
            </button>
            {form.heroImagen && <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('heroImagen', '')}>Quitar</button>}
          </div>

          <div className="field" style={{ marginTop: 14 }}>
            <label>O URL de imagen</label>
            <input className="input" value={form.heroImagen || ''} onChange={(e) => set('heroImagen', e.target.value)} placeholder="/hero.jpg o https://…" />
          </div>
          <div className="field">
            <label>Posición vertical de la imagen</label>
            <select className="select" value={form.heroPos || 'center'} onChange={(e) => set('heroPos', e.target.value)}>
              <option value="top">Arriba</option>
              <option value="center">Centro</option>
              <option value="bottom">Abajo</option>
            </select>
          </div>
        </div>

        {/* Textos */}
        <div className="card" style={{ padding: 24 }}>
          <h2 className="section-title" style={{ fontSize: '1.05rem', marginBottom: 6 }}>Textos de la portada</h2>
          <div className="field"><label>Línea superior (eyebrow)</label>
            <input className="input" value={form.heroEyebrow || ''} onChange={(e) => set('heroEyebrow', e.target.value)} /></div>
          <div className="field"><label>Título</label>
            <input className="input" value={form.heroTitulo || ''} onChange={(e) => set('heroTitulo', e.target.value)} /></div>
          <div className="field"><label>Subtítulo</label>
            <textarea className="textarea" rows={2} value={form.heroSubtitulo || ''} onChange={(e) => set('heroSubtitulo', e.target.value)} /></div>
          <div className="pos-row2">
            <div className="field"><label>Texto del botón</label>
              <input className="input" value={form.ctaTexto || ''} onChange={(e) => set('ctaTexto', e.target.value)} /></div>
            <div className="field"><label>Link del botón</label>
              <input className="input" value={form.ctaLink || ''} onChange={(e) => set('ctaLink', e.target.value)} placeholder="/catalogo" /></div>
          </div>
          <div className="field"><label>Nota (debajo del botón)</label>
            <input className="input" value={form.heroNota || ''} onChange={(e) => set('heroNota', e.target.value)} placeholder="Envíos a todo el país" /></div>
        </div>

        <div className="form-actions" style={{ gridColumn: '1 / -1' }}>
          <button type="submit" className="btn btn-primary" disabled={saving || subiendo}>{saving ? 'Guardando…' : 'Guardar portada'}</button>
          {ok && <span className="save-ok" style={{ alignSelf: 'center' }}>✓ Guardado</span>}
        </div>
      </form>
    </Wrap>
  );
};

export default HomeSettings;
