// src/services/tiendaService.js
// Datos de contacto del local, editables desde el panel (config/tienda).
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { STORE_INFO } from '../config/store';

const COL = 'config';
const DOC = 'tienda';

export const TIENDA_DEFAULT = {
  nombre: STORE_INFO.nombre || 'Papel & Fiesta',
  whatsapp: STORE_INFO.whatsapp || '',
  email: STORE_INFO.email || '',
};

export async function getTienda() {
  if (!isFirebaseConfigured) return { ...TIENDA_DEFAULT };
  try {
    const snap = await getDoc(doc(db, COL, DOC));
    const data = snap.exists() ? (snap.data() || {}) : {};
    const limpio = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v != null));
    return { ...TIENDA_DEFAULT, ...limpio };
  } catch {
    return { ...TIENDA_DEFAULT };
  }
}

export async function saveTienda(data) {
  if (isFirebaseConfigured) {
    await setDoc(doc(db, COL, DOC), { ...data, actualizadoEn: serverTimestamp() }, { merge: true });
  }
  return data;
}
