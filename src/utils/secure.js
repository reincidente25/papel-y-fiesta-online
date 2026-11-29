// src/utils/secure.js
// Fuerza https en URLs (evita "contenido mixto" que marca la página como no segura).
export const httpsUrl = (u) =>
  (typeof u === 'string' && /^http:\/\//i.test(u)) ? u.replace(/^http:\/\//i, 'https://') : u;

// Normaliza las imágenes de un producto a https.
export const secureProduct = (p) => (!p ? p : {
  ...p,
  imagen: httpsUrl(p.imagen),
  imagenes: Array.isArray(p.imagenes) ? p.imagenes.map(httpsUrl) : p.imagenes,
  variantes: Array.isArray(p.variantes) ? p.variantes.map((v) => ({ ...v, imagen: httpsUrl(v.imagen) })) : p.variantes,
});
