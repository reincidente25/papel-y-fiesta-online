// src/components/store/WhatsappFab.jsx
// Botón flotante de contacto por WhatsApp (en toda la tienda).
import { useStoreInfo } from '../../hooks/useStoreInfo';
import './WhatsappFab.css';

const WhatsappFab = () => {
  const { whatsapp } = useStoreInfo();
  const num = (whatsapp || '').replace(/[^\d]/g, '');
  if (!num) return null;
  const msg = '¡Hola Papel & Fiesta! 👋 Quería hacer una consulta.';
  const href = `https://api.whatsapp.com/send?phone=${num}&text=${encodeURIComponent(msg)}`;
  return (
    <a className="wa-fab" href={href} target="_blank" rel="noreferrer" aria-label="Contactar por WhatsApp" title="Escribinos por WhatsApp">
      <svg viewBox="0 0 32 32" width="30" height="30" fill="currentColor" aria-hidden="true">
        <path d="M16 3C9.4 3 4 8.4 4 15c0 2.1.6 4.2 1.6 6L4 29l8.2-1.6c1.7.9 3.7 1.4 5.8 1.4h.02C22.6 28.8 28 23.4 28 16.8 28 9.4 22.6 3 16 3zm0 23.3c-1.8 0-3.5-.5-5-1.4l-.4-.2-4.9.9.9-4.8-.2-.4c-1-1.6-1.5-3.4-1.5-5.3C4.9 10 9.9 5 16 5s11.1 5 11.1 11.1S22.1 26.3 16 26.3zm5.5-7.8c-.3-.2-1.8-.9-2-1-.3-.1-.5-.2-.7.1-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.4.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.2-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.3 5.2 4.6.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.2-.6-.4z"/>
      </svg>
    </a>
  );
};

export default WhatsappFab;
