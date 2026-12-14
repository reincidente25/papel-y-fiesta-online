// src/pages/admin/Configuracion.jsx
// Configuración de la tienda en pestañas: Categorías, Promoción y Pagos.
import { useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminCategories from './AdminCategories';
import HomeSettings from './HomeSettings';
import PromoSettings from './PromoSettings';
import PagosPanel from './PagosPanel';
import EmailsPanel from './EmailsPanel';
import ContactoPanel from './ContactoPanel';

const TABS = [
  { id: 'portada', label: '🖼️ Portada' },
  { id: 'categorias', label: '🏷️ Categorías' },
  { id: 'promo', label: '🎯 Promoción' },
  { id: 'pagos', label: '🏦 Pagos' },
  { id: 'contacto', label: '📞 Contacto y pie' },
  { id: 'correos', label: '✉️ Correos' },
];

const Configuracion = () => {
  const [tab, setTab] = useState('portada');
  return (
    <AdminLayout title="Configuración">
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      {tab === 'portada' && <HomeSettings embedded />}
      {tab === 'categorias' && <AdminCategories embedded />}
      {tab === 'promo' && <PromoSettings embedded />}
      {tab === 'pagos' && <PagosPanel />}
      {tab === 'contacto' && <ContactoPanel />}
      {tab === 'correos' && <EmailsPanel />}
    </AdminLayout>
  );
};

export default Configuracion;
