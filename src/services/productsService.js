// src/services/productsService.js
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  writeBatch, query, where, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { MOCK_MODE } from '../config/app';
import { MOCK_PRODUCTS } from '../data/mockProducts';
import { secureProduct } from '../utils/secure';

const COL = 'productos';
const useMock = MOCK_MODE || !isFirebaseConfigured;

/**
 * Capa de acceso a productos.
 * Si Firebase no está configurado, devuelve datos mock para poder
 * desarrollar la UI sin backend.
 */

export async function getProducts() {
  if (useMock) return [...MOCK_PRODUCTS];
  const snap = await getDocs(query(collection(db, COL), orderBy('nombre')));
  return snap.docs.map((d) => secureProduct({ id: d.id, ...d.data() }));
}

export async function getPublicProducts() {
  // Solo los marcados "mostrar en web" y no pausados/borrador
  const all = await getProducts();
  return all.filter((p) => p.mostrarWeb === true && (p.estado === 'activo' || p.estado === 'sin_stock'));
}

export async function getProductById(id) {
  if (useMock) return MOCK_PRODUCTS.find((p) => p.id === id) || null;
  const ref = doc(db, COL, id);
  const snap = await getDoc(ref);
  return snap.exists() ? secureProduct({ id: snap.id, ...snap.data() }) : null;
}

export async function getFeaturedProducts(max = 10) {
  const pub = await getPublicProducts();
  const destacados = pub.filter((p) => p.destacado);
  // Si todavía no hay destacados marcados, mostramos otros productos web.
  return (destacados.length ? destacados : pub).slice(0, max);
}

export async function createProduct(data) {
  // Si viene con código, lo usamos como ID del documento (fácil de encontrar).
  const id = data.codigo ? String(data.codigo).trim().replace(/\//g, '-') : null;
  if (useMock) {
    const nuevo = { id: id || `demo-${Date.now()}`, ...data };
    MOCK_PRODUCTS.push(nuevo);
    return nuevo.id;
  }
  if (id) {
    await setDoc(doc(db, COL, id), { ...data, creadoEn: serverTimestamp(), actualizadoEn: serverTimestamp() }, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, COL), {
    ...data,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  });
  return ref.id;
}

export async function updateProduct(id, data) {
  if (useMock) {
    const i = MOCK_PRODUCTS.findIndex((p) => p.id === id);
    if (i >= 0) MOCK_PRODUCTS[i] = { ...MOCK_PRODUCTS[i], ...data };
    return;
  }
  await updateDoc(doc(db, COL, id), { ...data, actualizadoEn: serverTimestamp() });
}

export async function deleteProduct(id) {
  if (useMock) {
    const i = MOCK_PRODUCTS.findIndex((p) => p.id === id);
    if (i >= 0) MOCK_PRODUCTS.splice(i, 1);
    return;
  }
  await deleteDoc(doc(db, COL, id));
}

// Actualiza varios productos con los mismos campos (acción masiva del panel).
export async function bulkUpdateProducts(ids, data) {
  if (useMock) {
    for (const id of ids) {
      const i = MOCK_PRODUCTS.findIndex((p) => p.id === id);
      if (i >= 0) MOCK_PRODUCTS[i] = { ...MOCK_PRODUCTS[i], ...data };
    }
    return;
  }
  for (let i = 0; i < ids.length; i += 450) {
    const chunk = ids.slice(i, i + 450);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, COL, id), { ...data, actualizadoEn: serverTimestamp() });
    }
    await batch.commit();
  }
}

export async function getProductsByCategory(categoria) {
  if (useMock) return MOCK_PRODUCTS.filter((p) => p.categoria === categoria);
  const snap = await getDocs(query(collection(db, COL), where('categoria', '==', categoria)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
