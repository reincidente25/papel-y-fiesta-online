// src/pages/admin/AdminProducts.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import Loader from '../../components/common/Loader';
import { getProducts, deleteProduct, bulkUpdateProducts } from '../../services/productsService';
import { getCategories } from '../../services/categoriesService';
import { PRODUCT_STATUS } from '../../constants';
import { formatMoney } from '../../utils/format';

const PAGE_SIZE = 50;

// Stock bajo = tiene stock mínimo definido y el stock actual lo alcanzó (pero no está en 0).
const esStockBajo = (p) => p.stockMinimo > 0 && p.stock > 0 && p.stock <= p.stockMinimo;

const AdminProducts = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('todas');
  const [filterEstado, setFilterEstado] = useState('activo'); // todos | activo | pausado
  const [verCompra, setVerCompra] = useState(false);
  const [filterVis, setFilterVis] = useState('todos');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(() => new Set());
  const [busy, setBusy] = useState(false);

  const load = () => { setLoading(true); getProducts().then(setProducts).finally(() => setLoading(false)); };
  useEffect(load, []);
  useEffect(() => { getCategories({ soloActivas: false }).then(setCategories); }, []);

  // Base para los KPIs según el estado elegido (así los conteos reflejan activos/pausados).
  const baseKpi = useMemo(() => {
    if (filterEstado === 'activo') return products.filter((p) => p.estado === 'activo');
    if (filterEstado === 'pausado') return products.filter((p) => p.estado !== 'activo');
    return products;
  }, [products, filterEstado]);

  const kpis = useMemo(() => ({
    activos: products.filter((p) => p.estado === 'activo').length,
    stockBajo: baseKpi.filter(esStockBajo).length,
    sinStock: baseKpi.filter((p) => (p.stock || 0) <= 0).length,
    sinPrecio: baseKpi.filter((p) => !(p.precioVenta > 0)).length,
  }), [products, baseKpi]);

  const handleDelete = async (id, nombre) => {
    if (!window.confirm(`¿Eliminar "${nombre}"?`)) return;
    await deleteProduct(id);
    load();
  };

  const visible = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter((p) => {
      if (q && !`${p.codigo || ''} ${p.nombre || ''} ${p.nombreWeb || ''} ${p.categoriaNombre || ''}`.toLowerCase().includes(q)) return false;
      if (filterCat !== 'todas' && p.categoria !== filterCat) return false;
      if (filterEstado === 'activo' && p.estado !== 'activo') return false;
      if (filterEstado === 'pausado' && p.estado === 'activo') return false;
      if (filterVis === 'web' && !p.mostrarWeb) return false;
      if (filterVis === 'ocultos' && p.mostrarWeb) return false;
      if (filterVis === 'destacados' && !p.destacado) return false;
      if (filterVis === 'sin_stock' && (p.stock || 0) > 0) return false;
      if (filterVis === 'stock_bajo' && !esStockBajo(p)) return false;
      if (filterVis === 'sin_precio' && p.precioVenta > 0) return false;
      return true;
    });
  }, [products, search, filterCat, filterEstado, filterVis]);

  // Click en un KPI: aplica/saca ese filtro
  const setVis = (v) => setFilterVis((cur) => (cur === v ? 'todos' : v));

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageItems = visible.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  useEffect(() => { setPage(0); }, [search, filterCat, filterEstado, filterVis]);

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const pageAllSelected = pageItems.length > 0 && pageItems.every((p) => selected.has(p.id));
  const togglePage = () => setSelected((s) => {
    const n = new Set(s);
    if (pageAllSelected) pageItems.forEach((p) => n.delete(p.id)); else pageItems.forEach((p) => n.add(p.id));
    return n;
  });
  const clearSel = () => setSelected(new Set());
  const allFilteredSelected = visible.length > 0 && visible.every((p) => selected.has(p.id));
  const toggleAllFiltered = () => (allFilteredSelected ? clearSel() : setSelected(new Set(visible.map((p) => p.id))));

  // Mostrar/ocultar un producto de la web directo desde la tabla.
  const toggleWeb = async (p) => {
    const nuevo = !p.mostrarWeb;
    setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, mostrarWeb: nuevo, destacado: nuevo ? x.destacado : false } : x)));
    try { await bulkUpdateProducts([p.id], nuevo ? { mostrarWeb: true } : { mostrarWeb: false, destacado: false }); }
    catch { load(); }
  };

  const applyBulk = async (data, label) => {
    const ids = [...selected];
    if (ids.length === 0) return;
    if (!window.confirm(`${label} en ${ids.length} producto(s)?`)) return;
    setBusy(true);
    try { await bulkUpdateProducts(ids, data); clearSel(); load(); } finally { setBusy(false); }
  };

  const moverACategoria = async (catId) => {
    const ids = [...selected];
    if (!ids.length) return;
    const cat = categories.find((c) => c.id === catId);
    if (!window.confirm(`Mover ${ids.length} producto(s) a "${cat?.name || catId}"?`)) return;
    setBusy(true);
    try { await bulkUpdateProducts(ids, { categoria: catId, categoriaNombre: cat?.name || '' }); clearSel(); load(); }
    finally { setBusy(false); }
  };

  const descargar = () => {
    const cols = ['codigo', 'nombre', 'nombreWeb', 'categoriaNombre', 'precioCosto', 'precioVenta', 'stock', 'stockMinimo', 'estado', 'mostrarWeb', 'destacado'];
    const esc = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [cols.join(','), ...visible.map((p) => cols.map((c) => esc(p[c])).join(','))].join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'productos.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout title="Productos">
      <p className="muted" style={{ marginBottom: 6 }}>{kpis.activos} productos activos · {categories.length} categorías</p>

      {/* KPIs (clicables para filtrar) */}
      <div className="stats-row">
        <button type="button" className={`stat ok ${filterEstado === 'activo' ? 'is-active' : ''}`} onClick={() => setFilterEstado((c) => (c === 'activo' ? 'todos' : 'activo'))}>
          <span className="stat-ic">📦</span><div><div className="stat-v">{kpis.activos}</div><div className="stat-l">Activos</div></div></button>
        <div className="stat info"><span className="stat-ic">🏷️</span><div><div className="stat-v">{categories.length}</div><div className="stat-l">Categorías</div></div></div>
        <button type="button" className={`stat warn ${filterVis === 'stock_bajo' ? 'is-active' : ''}`} onClick={() => setVis('stock_bajo')}>
          <span className="stat-ic">⚠️</span><div><div className="stat-v">{kpis.stockBajo}</div><div className="stat-l">Stock bajo</div></div></button>
        <button type="button" className={`stat danger ${filterVis === 'sin_stock' ? 'is-active' : ''}`} onClick={() => setVis('sin_stock')}>
          <span className="stat-ic">🚫</span><div><div className="stat-v">{kpis.sinStock}</div><div className="stat-l">Sin stock</div></div></button>
        <button type="button" className={`stat danger ${filterVis === 'sin_precio' ? 'is-active' : ''}`} onClick={() => setVis('sin_precio')}>
          <span className="stat-ic">💲</span><div><div className="stat-v">{kpis.sinPrecio}</div><div className="stat-l">Sin precio venta</div></div></button>
      </div>

      {/* Filtros */}
      <div className="card" style={{ padding: 14, marginBottom: 16 }}>
        <div className="spread" style={{ gap: 10, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: 1, minWidth: 220 }} placeholder="🔎 Buscar por nombre, código o categoría..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="select" style={{ maxWidth: 210 }} value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option value="todas">Todas las categorías</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="select" style={{ maxWidth: 150 }} value={filterEstado} onChange={(e) => setFilterEstado(e.target.value)}>
            <option value="todos">Todos los estados</option>
            <option value="activo">Solo activos</option>
            <option value="pausado">Pausados / borrador</option>
          </select>
          <select className="select" style={{ maxWidth: 180 }} value={filterVis} onChange={(e) => setFilterVis(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="web">En la web</option>
            <option value="ocultos">Ocultos de web</option>
            <option value="destacados">Destacados</option>
            <option value="stock_bajo">Stock bajo</option>
            <option value="sin_stock">Sin stock</option>
            <option value="sin_precio">Sin precio venta</option>
          </select>
        </div>
      </div>

      {/* Acciones de la lista */}
      <div className="row gap-8" style={{ justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-ghost btn-sm" onClick={descargar}>⬇️ Descargar lista</button>
        <Link to="/admin/productos/nuevo" className="btn btn-primary btn-sm">+ Nuevo producto</Link>
      </div>

      {/* Barra de acciones masivas */}
      {selected.size > 0 && (
        <div className="bulk-bar">
          <span className="bulk-count">{selected.size} seleccionado(s)</span>
          {!allFilteredSelected && <button className="btn-link" onClick={() => setSelected(new Set(visible.map((p) => p.id)))}>Seleccionar los {visible.length} que coinciden</button>}
          <div className="bulk-actions">
            <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => applyBulk({ mostrarWeb: true }, 'Mostrar en web')}>🌐 Mostrar en web</button>
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => applyBulk({ mostrarWeb: false, destacado: false }, 'Ocultar de la web')}>Ocultar</button>
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => applyBulk({ mostrarWeb: true, destacado: true }, 'Marcar destacado')}>★ Destacar</button>
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => applyBulk({ destacado: false }, 'Quitar destacado')}>Quitar destacado</button>
            <select className="select" style={{ maxWidth: 190 }} disabled={busy} value="" onChange={(e) => { if (e.target.value) moverACategoria(e.target.value); e.target.value = ''; }}>
              <option value="">📁 Mover a categoría…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="btn btn-ghost btn-sm" onClick={clearSel}>Limpiar</button>
          </div>
        </div>
      )}

      {loading ? <Loader /> : (
        <>
          <div className="spread" style={{ marginBottom: 10 }}>
            <span className="muted">{visible.length} productos</span>
            <label className="row gap-8" style={{ cursor: 'pointer', fontSize: '.85rem' }}>
              <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} /> Seleccionar todos ({visible.length})
            </label>
          </div>

          <div className="table-wrap card">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 34 }}><input type="checkbox" checked={pageAllSelected} onChange={togglePage} /></th>
                  <th>Código / Nombre</th><th>Categoría</th>
                  <th className="num">
                    P. Compra{' '}
                    <button type="button" className="eye-btn" title={verCompra ? 'Ocultar' : 'Ver precios de compra'} onClick={() => setVerCompra((v) => !v)}>
                      {verCompra ? '🙈' : '👁️'}
                    </button>
                  </th>
                  <th className="num">P. Venta</th>
                  <th>Stock</th><th>Estado</th><th>Web</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr><td colSpan={9} className="muted">No hay productos.</td></tr>
                ) : pageItems.map((p) => {
                  const st = PRODUCT_STATUS[p.estado] || PRODUCT_STATUS.borrador;
                  const stockCls = p.stock <= 0 ? 'stock-0' : (esStockBajo(p) ? 'stock-low' : 'stock-ok');
                  return (
                    <tr key={p.id} className={selected.has(p.id) ? 'row-sel' : ''}>
                      <td><input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} /></td>
                      <td>
                        <div className="row gap-12">
                          {p.imagen
                            ? <img className="table-thumb" src={p.imagen} alt="" loading="lazy" />
                            : <span className="table-thumb thumb-ph">📦</span>}
                          <span className="code-chip">{p.codigo || '—'}</span>
                          <span><span className="prod-name">{p.nombreWeb || p.nombre}</span>{p.marca && <span className="prod-marca">{p.marca}</span>}{p.tieneVariantes && p.variantes?.length ? <span className="badge badge-info" style={{ marginLeft: 6 }}>{p.variantes.length} variantes</span> : null}</span>
                        </div>
                      </td>
                      <td>{p.categoriaNombre ? <span className="cat-chip-sm">{p.categoriaNombre}</span> : <span className="muted">—</span>}</td>
                      <td className="num">{verCompra ? formatMoney(p.precioCosto) : <span className="muted">•••</span>}</td>
                      <td className="num">{formatMoney(p.precioVenta)}</td>
                      <td>
                        <span className={`stock-n ${stockCls}`}>{p.stock ?? 0}</span>
                        {p.stockMinimo > 0 && <span className="stock-min">mín.{p.stockMinimo}</span>}
                      </td>
                      <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                      <td>
                        <label className="switch" title={p.mostrarWeb ? 'En la web' : 'Oculto de la web'}>
                          <input type="checkbox" checked={Boolean(p.mostrarWeb)} onChange={() => toggleWeb(p)} />
                          <span className="track" />
                          {p.destacado && p.mostrarWeb && <span className="switch-label" style={{ color: 'var(--primary)' }}>★</span>}
                        </label>
                      </td>
                      <td>
                        <div className="table-actions">
                          <Link to={`/admin/productos/${p.id}`} className="icon-btn" title="Editar">✏️</Link>
                          <button className="icon-btn danger" title="Eliminar" onClick={() => handleDelete(p.id, p.nombre)}>🗑️</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pageCount > 1 && (
            <div className="pager">
              <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>← Anterior</button>
              <span className="muted">Página {page + 1} de {pageCount}</span>
              <button className="btn btn-ghost btn-sm" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>Siguiente →</button>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
};

export default AdminProducts;
