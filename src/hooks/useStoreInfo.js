// src/hooks/useStoreInfo.js
// Datos de contacto del local (config/tienda) con respaldo al código.
import { useEffect, useState } from 'react';
import { getTienda, TIENDA_DEFAULT } from '../services/tiendaService';

export function useStoreInfo() {
  const [info, setInfo] = useState(TIENDA_DEFAULT);
  useEffect(() => { getTienda().then(setInfo).catch(() => {}); }, []);
  return info;
}
