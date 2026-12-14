// src/services/homeService.js
// Configuración editable de la portada (config/home), con respaldo a src/config/landing.
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { LANDING } from '../config/landing';

const COL = 'config';
const DOC = 'home';

export const HOME_DEFAULT = { ...LANDING };

export async function getHome() {
  if (!isFirebaseConfigured) return { ...HOME_DEFAULT };
  try {
    const snap = await getDoc(doc(db, COL, DOC));
    const data = snap.exists() ? (snap.data() || {}) : {};
    // Vacíos no pisan los valores por defecto.
    const limpio = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v != null));
    const merged = { ...HOME_DEFAULT, ...limpio };
    if (typeof merged.heroImagen === 'string') merged.heroImagen = merged.heroImagen.replace(/^http:\/\//i, 'https://');
    return merged;
  } catch {
    return { ...HOME_DEFAULT };
  }
}

export async function saveHome(data) {
  if (isFirebaseConfigured) {
    await setDoc(doc(db, COL, DOC), { ...data, actualizadoEn: serverTimestamp() }, { merge: true });
  }
  return data;
}
