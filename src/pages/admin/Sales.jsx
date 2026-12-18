// src/pages/admin/Sales.jsx
import { useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Loader from '../../components/common/Loader';
import Modal from '../../components/common/Modal';
import { getSalesPage, getSalesStats, createSale } from '../../services/salesService';
import { getProducts } from '../../services/productsService';
import { getCustomers } from '../../services/customersService';
import { PAYMENT_METHODS, PAYMENT_METHODS_LIST, SALE_CHANNELS } from '../../constants';
import { formatMoney, formatDateTime, toDate } from '../../utils/format';
import { tieneVariantes as hayVariantes, varianteLabel } from '../../utils/variants';
import MoneyInput from '../../components/common/MoneyInput';
import { useRecargos } from '../../hooks/useRecargos';

const PAGE = 20;

const Sales = () => {
  const { recargoDebito, creditoOpciones, pctDe } = useRecargos();
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({ ventasHoy: 0, totalHoy: 0, totalMes: 0, canceladas: 0 });
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Estado de la venta en curso
  const [lines, setLines] = useState([]);
  const [descuento, setDescuento] = useState(0);
  const [descTipo, setDescTipo] = useState('monto'); // 'monto' | 'porcentaje'
  const [cuotas, setCuotas] = useState(1);
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [combinado, setCombinado] = useState(false);
  const [pagos, setPagos] = useState([]); // [{ metodo, cuotas, monto }]  monto = base asignado
  const [canal, setCanal] = useState('local');
  const [clienteId, setClienteId] = useState('');
  const [query, setQuery] = useState('');
  const [expandido, setExpandido] = useState(null); // producto con variantes desplegado

  // Filtro por fecha y detalle
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [detail, setDetail] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([getSalesPage({ pageSize: PAGE }), getSalesStats(), getProducts(), getCustomers()])
      .then(([pageRes, st, p, c]) => {
        setSales(pageRes.items);
        setCursor(pageRes.cursor);
        setHasMore(pageRes.hasMore);
        setStats(st);
        setProducts(p);
        setCustomers(c);
      })
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await getSalesPage({ pageSize: PAGE, cursor });
      setSales((prev) => [...prev, ...res.items]);
      setCursor(res.cursor);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const openNew = () => {
    setLines([]); setDescuento(0); setDescTipo('monto'); setCuotas(1);
    setMetodoPago('efectivo'); setCanal('local'); setClienteId(''); setQuery('');
    setCombinado(false); setPagos([]);
    setModal(true);
  };

  const cambiarMetodo = (m) => {
    setMetodoPago(m);
    setCuotas(1); // débito = 1; crédito arranca en 1 pago
  };

  const addLine = (p, variante = null) => {
    const key = variante ? `${p.id}::${variante.id}` : p.id;
    setLines((ls) => {
      const ex = ls.find((l) => l.key === key);
      if (ex) return ls.map((l) => l.key === key ? { ...l, cantidad: l.cantidad + 1 } : l);
      const esVarios = String(p.nombre || '').trim().toLowerCase() === 'varios'
        || String(p.codigo || '').trim().toUpperCase() === 'VARIOS';
      return [...ls, {
        key,
        productoId: p.id, codigo: p.codigo || '',
        varianteId: variante?.id || '', variante: variante ? varianteLabel(variante) : '',
        nombre: variante ? `${p.nombre} — ${varianteLabel(variante)}` : p.nombre,
        cantidad: 1,
        precioUnit: esVarios ? 0 : p.precioVenta,
        precioEditable: esVarios,
        stock: p.stock,
      }];
    });
    setQuery('');
    setExpandido(null);
  };

  // Se permite superar el stock (vender con stock 0 / dejarlo negativo por ajustes).
  const changeQty = (key, delta) => setLines((ls) => ls.map((l) => {
    if (l.key !== key) return l;
    return { ...l, cantidad: Math.max(1, l.cantidad + delta) };
  }));
  const setPrecio = (key, val) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, precioUnit: Number(val) || 0 } : l)));
  const delLine = (key) => setLines((ls) => ls.filter((l) => l.key !== key));

  const results = (() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    // Puntaje de relevancia: nombre exacto > empieza con > código > el resto.
    const score = (p) => {
      const nom = String(p.nombre || '').toLowerCase();
      const cod = String(p.codigo || '').toLowerCase();
      if (nom === q || cod === q) return 0;
      if (nom.startsWith(q)) return 1;
      if (cod.startsWith(q)) return 2;
      if (nom.includes(q)) return 3;
      return 4;
    };
    return products
      .filter((p) => `${p.codigo || ''} ${p.nombre || ''} ${p.nombreWeb || ''} ${p.categoriaNombre || ''} ${p.marca || ''}`.toLowerCase().includes(q))
      .map((p) => ({ p, s: score(p) }))
      .sort((a, b) => a.s - b.s || String(a.p.nombre || '').localeCompare(String(b.p.nombre || '')))
      .slice(0, 12)
      .map((x) => x.p);
  })();
  const totalItems = lines.reduce((n, l) => n + l.cantidad, 0);

  const subtotal = lines.reduce((n, l) => n + l.precioUnit * l.cantidad, 0);
  const descValor = Number(descuento) || 0;
  const montoDesc = Math.min(descTipo === 'porcentaje' ? subtotal * (descValor / 100) : descValor, subtotal);
  const base = Math.max(0, subtotal - montoDesc);

  // Pago combinado: cada línea lleva un recargo sobre su monto base asignado.
  const pagosCalc = pagos.map((p) => {
    const monto = Number(p.monto) || 0;
    const pct = pctDe(p.metodo, p.cuotas);
    return { ...p, monto, recargoPct: pct, recargoMonto: monto * (pct / 100) };
  });
  const asignado = pagosCalc.reduce((n, p) => n + p.monto, 0);
  const faltaAsignar = Math.round((base - asignado) * 100) / 100;

  const recargoPct = combinado ? 0 : pctDe(metodoPago, cuotas);
  const recargoMonto = combinado
    ? pagosCalc.reduce((n, p) => n + p.recargoMonto, 0)
    : base * (recargoPct / 100);
  const total = base + recargoMonto;

  const addPago = () => setPagos((ps) => [...ps, { metodo: 'efectivo', cuotas: 1, monto: Math.max(0, faltaAsignar) }]);
  const setPago = (i, patch) => setPagos((ps) => ps.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  const delPago = (i) => setPagos((ps) => ps.filter((_, idx) => idx !== i));
  const toggleCombinado = (on) => {
    setCombinado(on);
    setPagos(on ? [{ metodo: 'efectivo', cuotas: 1, monto: base }] : []);
  };

  const combinadoOk = !combinado || (pagos.length >= 1 && Math.abs(faltaAsignar) < 0.5);

  const save = async () => {
    if (lines.length === 0 || !combinadoOk) return;
    setSaving(true);
    try {
      const cli = customers.find((c) => c.id === clienteId);
      await createSale({
        canal, items: lines,
        metodoPago: combinado ? 'combinado' : metodoPago,
        pagos: combinado ? pagosCalc.map((p) => ({ metodo: p.metodo, cuotas: p.metodo === 'credito' ? p.cuotas : 0, monto: p.monto, recargoPct: p.recargoPct, recargoMonto: p.recargoMonto })) : null,
        cliente: cli?.nombre || 'Consumidor final', clienteId,
        cuotas: combinado ? 0 : (metodoPago === 'credito' ? cuotas : (metodoPago === 'debito' ? 1 : 0)),
        tipoDescuento: descTipo === 'porcentaje' ? 'Porcentaje' : 'Monto fijo',
        valorDesc: descValor, montoDesc, recargoPct, recargoMonto,
      });
      setModal(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const filtered = sales.filter((s) => {
    const f = toDate(s.fecha);
    if (!f) return !desde && !hasta;
    if (desde && f < new Date(desde)) return false;
    if (hasta && f > new Date(hasta + 'T23:59:59')) return false;
    return true;
  });

  // Lookup de productos para mostrar imágenes en el detalle
  const prodMap = useMemo(() => {
    const m = new Map();
    for (const p of products) { m.set(p.id, p); if (p.codigo) m.set(p.codigo, p); }
    return m;
  }, [products]);
  const itemImg = (i) => (prodMap.get(i.productoId) || prodMap.get(i.codigo))?.imagen || '';

  const payChip = (m) => {
    const p = PAYMENT_METHODS[m];
    return <span className={`badge ${p?.badge || 'badge-muted'}`}>{p?.icon || '•'} {p?.label || m}</span>;
  };

  return (
    <AdminLayout title="Ventas">
      <div className="stats-row" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="stat info"><span className="stat-ic">🧾</span><div><div className="stat-v">{stats.ventasHoy}</div><div className="stat-l">Ventas hoy</div></div></div>
        <div className="stat ok"><span className="stat-ic">📅</span><div><div className="stat-v">{formatMoney(stats.totalHoy)}</div><div className="stat-l">Total hoy</div></div></div>
        <div className="stat ok"><span className="stat-ic">📆</span><div><div className="stat-v">{formatMoney(stats.totalMes)}</div><div className="stat-l">Total del mes</div></div></div>
        <div className="stat danger"><span className="stat-ic">🚫</span><div><div className="stat-v">{stats.canceladas}</div><div className="stat-l">Canceladas</div></div></div>
      </div>

      <div className="toolbar">
        <div className="row gap-12">
          <h2 className="section-title">Historial</h2>
          <div className="row gap-8">
            <input className="input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} title="Desde" />
            <span className="muted">→</span>
            <input className="input" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} title="Hasta" />
            {(desde || hasta) && <button className="btn btn-ghost btn-sm" onClick={() => { setDesde(''); setHasta(''); }}>Limpiar</button>}
          </div>
        </div>
        <button className="btn btn-primary" onClick={openNew}>+ Nueva venta</button>
      </div>

      {loading ? <Loader /> : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr><th>Fecha y hora</th><th>Canal</th><th>Ítems</th><th>Pago</th><th>Cliente</th><th className="num">Total</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="muted">No hay ventas en el período.</td></tr>
              ) : filtered.map((s) => (
                <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => setDetail(s)}>
                  <td>{formatDateTime(s.fecha)}</td>
                  <td><span className={`badge ${SALE_CHANNELS[s.canal]?.badge || 'badge-muted'}`}>{SALE_CHANNELS[s.canal]?.label || s.canal}</span></td>
                  <td>{s.items.reduce((n, i) => n + i.cantidad, 0)}</td>
                  <td>{payChip(s.metodoPago)}</td>
                  <td>{s.cliente || '—'}</td>
                  <td className="num"><strong>{formatMoney(s.total)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && hasMore && !desde && !hasta && (
        <div className="pager">
          <button className="btn btn-ghost" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Cargando...' : 'Cargar más'}
          </button>
        </div>
      )}
      {!loading && (desde || hasta) && hasMore && (
        <p className="hint" style={{ textAlign: 'center', marginTop: 12 }}>
          El filtro por fecha aplica sobre las {sales.length} ventas cargadas. Limpiá el filtro para cargar más.
        </p>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Nueva venta" width="min(1360px, 95vw)">
        <div className="pos-grid" style={{ minHeight: '62vh' }}>
        <div>
        <div className="field pos-search" style={{ marginBottom: 6 }}>
          <label>Agregar productos</label>
          <input className="input" placeholder="🔎 Buscá por código o nombre y hacé clic para agregar..."
            value={query} onChange={(e) => setQuery(e.target.value)} />
          {results.length > 0 && (
            <div className="pos-results">
              {results.map((p) => {
                const conVar = hayVariantes(p);
                const sinStock = p.stock <= 0;
                if (conVar) {
                  const abierto = expandido === p.id;
                  return (
                    <div key={p.id}>
                      <div className="pos-result"
                        onClick={() => setExpandido(abierto ? null : p.id)}>
                        {p.imagen && <img src={p.imagen} alt="" />}
                        <span className="pos-result-name">{p.codigo ? <span className="code-chip" style={{ marginRight: 8 }}>{p.codigo}</span> : null}{p.nombre} <span className="badge badge-muted" style={{ marginLeft: 6 }}>{p.variantes.length} variantes</span></span>
                        <span className="pos-result-meta">{formatMoney(p.precioVenta)} · stock {p.stock}{sinStock ? ' ⚠️' : ''} · {abierto ? '▲' : '▼'}</span>
                      </div>
                      {abierto && p.variantes.map((v) => (
                        <div key={v.id} className="pos-result pos-subresult"
                          onClick={() => addLine(p, v)}>
                          {v.imagen && <img src={v.imagen} alt="" />}
                          <span className="pos-result-name">↳ {varianteLabel(v)}</span>
                          <span className="pos-result-meta">Elegir</span>
                        </div>
                      ))}
                    </div>
                  );
                }
                return (
                  <div key={p.id} className="pos-result"
                    onClick={() => addLine(p)}>
                    {p.imagen && <img src={p.imagen} alt="" />}
                    <span className="pos-result-name">{p.codigo ? <span className="code-chip" style={{ marginRight: 8 }}>{p.codigo}</span> : null}{p.nombre}</span>
                    <span className="pos-result-meta">{formatMoney(p.precioVenta)} · stock {p.stock}{sinStock ? ' ⚠️' : ''}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {lines.length === 0 ? (
          <div className="pos-empty">Todavía no agregaste productos. Buscá arriba y hacé clic para sumarlos.</div>
        ) : (
          <div className="pos-cart">
            {lines.map((l) => (
              <div className="pos-cart-item" key={l.key}>
                <div>
                  <div className="pos-cart-name">{l.nombre}</div>
                  {l.precioEditable ? (
                    <div className="pos-cart-price" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>Monto:</span>
                      <div style={{ width: 130 }}><MoneyInput value={l.precioUnit} onChange={(n) => setPrecio(l.key, n)} /></div>
                    </div>
                  ) : (
                    <div className="pos-cart-price">{formatMoney(l.precioUnit)} c/u · stock {l.stock}</div>
                  )}
                </div>
                <div className="qty-mini">
                  <button type="button" onClick={() => changeQty(l.key, -1)}>−</button>
                  <span>{l.cantidad}</span>
                  <button type="button" onClick={() => changeQty(l.key, +1)}>+</button>
                </div>
                <span className="pos-line-total">{formatMoney(l.precioUnit * l.cantidad)}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => delLine(l.key)}>✕</button>
              </div>
            ))}
            <p className="hint" style={{ textAlign: 'right' }}>{totalItems} unidad(es) · {lines.length} producto(s)</p>
          </div>
        )}
        </div>

        {/* Resumen / cobro */}
        <aside className="pos-aside">
          <div className="pos-row2">
            <div className="field"><label>Canal</label>
              <select className="select" value={canal} onChange={(e) => setCanal(e.target.value)}>
                {Object.values(SALE_CHANNELS).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select></div>
            <div className="field"><label>Cliente</label>
              <select className="select" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                <option value="">Consumidor final</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select></div>
          </div>

          <div className="field">
            <div className="spread" style={{ alignItems: 'center' }}>
              <label style={{ margin: 0 }}>Medio de pago</label>
              <label className="row gap-8" style={{ cursor: 'pointer', fontSize: '.82rem' }}>
                <input type="checkbox" checked={combinado} onChange={(e) => toggleCombinado(e.target.checked)} /> Combinado
              </label>
            </div>

            {!combinado && (
              <div className="pay-tiles" style={{ marginTop: 8 }}>
                {PAYMENT_METHODS_LIST.map((m) => {
                  const rec = m.value === 'debito' ? `+${recargoDebito}%`
                    : m.value === 'credito' ? 'según cuotas' : 'sin recargo';
                  return (
                    <button type="button" key={m.value}
                      className={`pay-tile ${metodoPago === m.value ? 'active' : ''}`}
                      onClick={() => cambiarMetodo(m.value)}>
                      <span className="pt-ic">{m.icon}</span>
                      <span className="pt-label">{m.label}</span>
                      <span className="pt-rec">{rec}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!combinado && metodoPago === 'credito' && (
            <div className="field"><label>Cuotas</label>
              <div className="chips">
                {creditoOpciones.map((c) => (
                  <button type="button" key={c.cuotas}
                    className={`chip ${cuotas === c.cuotas ? 'active' : ''}`}
                    onClick={() => setCuotas(c.cuotas)}>
                    {c.cuotas} {c.cuotas === 1 ? 'pago' : 'pagos'}<small>+{c.recargo}%</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          {combinado && (
            <div className="field">
              <div className="pago-comb">
                {pagosCalc.map((p, i) => (
                  <div className="pago-comb-row" key={i}>
                    <select className="select" value={p.metodo} onChange={(e) => setPago(i, { metodo: e.target.value, cuotas: 1 })}>
                      {PAYMENT_METHODS_LIST.map((m) => <option key={m.value} value={m.value}>{m.icon} {m.label}</option>)}
                    </select>
                    {p.metodo === 'credito' && (
                      <select className="select" style={{ maxWidth: 90 }} value={p.cuotas} onChange={(e) => setPago(i, { cuotas: Number(e.target.value) })}>
                        {creditoOpciones.map((c) => <option key={c.cuotas} value={c.cuotas}>{c.cuotas}x</option>)}
                      </select>
                    )}
                    <div style={{ flex: 1 }}><MoneyInput value={p.monto} onChange={(n) => setPago(i, { monto: n })} /></div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => delPago(i)}>✕</button>
                  </div>
                ))}
                <button type="button" className="btn btn-ghost btn-sm" onClick={addPago}>+ Agregar pago</button>
                <p className="hint" style={{ margin: '6px 0 0', color: Math.abs(faltaAsignar) < 0.5 ? 'var(--success)' : 'var(--danger)' }}>
                  Asignado {formatMoney(asignado)} de {formatMoney(base)}
                  {faltaAsignar > 0.5 ? ` · faltan ${formatMoney(faltaAsignar)}` : faltaAsignar < -0.5 ? ` · sobran ${formatMoney(-faltaAsignar)}` : ' · ✓ completo'}
                </p>
              </div>
            </div>
          )}

          <div className="field">
            <label>Descuento</label>
            <div className="desc-box">
              <div className="seg">
                <button type="button" className={descTipo === 'monto' ? 'active' : ''} onClick={() => setDescTipo('monto')}>$ Monto</button>
                <button type="button" className={descTipo === 'porcentaje' ? 'active' : ''} onClick={() => setDescTipo('porcentaje')}>% Porcentaje</button>
              </div>
              {descTipo === 'monto' ? (
                <MoneyInput value={descuento} onChange={(n) => setDescuento(n)} />
              ) : (
                <>
                  <div className="input-pct">
                    <input className="input" type="number" min="0" max="100" value={descuento}
                      onChange={(e) => setDescuento(e.target.value)} placeholder="0" />
                    <span>%</span>
                  </div>
                  <div className="chips chips-sm">
                    {[10, 15, 20, 25, 30, 50].map((p) => (
                      <button type="button" key={p} className={`chip ${Number(descuento) === p ? 'active' : ''}`} onClick={() => setDescuento(p)}>{p}%</button>
                    ))}
                  </div>
                </>
              )}
              {montoDesc > 0 && <p className="hint" style={{ margin: '2px 0 0' }}>Se descuenta {formatMoney(montoDesc)}</p>}
            </div>
          </div>

          <div className="pos-summary">
            <div className="spread"><span className="muted">Subtotal</span><span>{formatMoney(subtotal)}</span></div>
            {montoDesc > 0 && <div className="spread desc"><span>Descuento{descTipo === 'porcentaje' ? ` (${descValor}%)` : ''}</span><span>− {formatMoney(montoDesc)}</span></div>}
            {recargoMonto > 0 && <div className="spread rec"><span>Recargo{combinado ? '' : ` (${recargoPct}%)`}</span><span>+ {formatMoney(recargoMonto)}</span></div>}
            <div className="pos-total" style={{ marginTop: 0 }}><span>Total</span><span>{formatMoney(total)}</span></div>
            {cuotas > 1 && metodoPago === 'credito' && (
              <p className="hint" style={{ textAlign: 'right', margin: '4px 0 0' }}>{cuotas} cuotas de {formatMoney(total / cuotas)}</p>
            )}
          </div>

          <button className="btn btn-primary btn-block" onClick={save} disabled={saving || lines.length === 0 || !combinadoOk}>
            {saving ? 'Registrando...' : `Registrar venta · ${formatMoney(total)}`}
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setModal(false)}>Cancelar</button>
        </aside>
        </div>
      </Modal>

      {/* Consulta de venta realizada (comprobante) */}
      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="Detalle de venta" width={860}>
        {detail && (() => {
          const descuento = detail.montoDesc ?? detail.descuento ?? 0;
          const unidades = detail.items.reduce((n, i) => n + i.cantidad, 0);
          return (
            <div className="ticket-modal">
              <div className="ticket-head">
                <span className="brand" style={{ fontSize: '1.2rem' }}>
                  <span className="b-papel">Papel</span><span className="b-amp">&amp;</span><span className="b-fiesta">Fiesta</span>
                </span>
                <div className="t-date">{formatDateTime(detail.fecha)}</div>
              </div>

              <div className="ticket-info">
                <div className="ti"><span className="k">Cliente</span><span className="v">{detail.cliente || 'Consumidor final'}</span></div>
                <div className="ti"><span className="k">Canal</span><span className="v"><span className={`badge ${SALE_CHANNELS[detail.canal]?.badge || 'badge-muted'}`}>{SALE_CHANNELS[detail.canal]?.label || detail.canal}</span></span></div>
                <div className="ti"><span className="k">Medio de pago</span><span className="v">
                  {detail.metodoPago === 'combinado' && detail.pagos?.length
                    ? <span>{detail.pagos.map((p) => `${PAYMENT_METHODS[p.metodo]?.label || p.metodo}${p.metodo === 'credito' && p.cuotas > 1 ? ` ${p.cuotas}x` : ''}: ${formatMoney(p.monto + (p.recargoMonto || 0))}`).join(' · ')}</span>
                    : <>{payChip(detail.metodoPago)}{detail.cuotas > 0 ? ` · ${detail.cuotas} cuota${detail.cuotas > 1 ? 's' : ''}` : ''}</>}
                </span></div>
                <div className="ti"><span className="k">Unidades</span><span className="v">{unidades} ({detail.items.length} ítem/s)</span></div>
              </div>

              <div className="sale-items-head">
                <span>Productos</span>
                <span className="badge badge-muted">{detail.items.length} ítem/s · {unidades} u.</span>
              </div>
              <div className="sale-items">
                {detail.items.map((i, idx) => {
                  const img = itemImg(i);
                  return (
                    <div className="sale-item" key={idx}>
                      {img ? <img className="table-thumb" src={img} alt="" /> : <span className="table-thumb thumb-ph">📦</span>}
                      <div className="si-main">
                        <div className="si-name">{i.nombre}</div>
                        <div className="si-meta">
                          {i.codigo ? <span className="code-chip">{i.codigo}</span> : null}
                          <span>{formatMoney(i.precioUnit)} c/u</span>
                        </div>
                      </div>
                      <span className="si-qty">×{i.cantidad}</span>
                      <div className="si-amount">{formatMoney(i.subtotal ?? i.precioUnit * i.cantidad)}</div>
                    </div>
                  );
                })}
              </div>

              <div className="sale-totals">
                <div className="spread" style={{ marginBottom: 8, fontSize: '.98rem' }}><span className="muted">Subtotal</span><span>{formatMoney(detail.subtotal)}</span></div>
                {descuento > 0 && <div className="spread" style={{ marginBottom: 8, fontSize: '.98rem' }}><span className="muted">Descuento</span><span>− {formatMoney(descuento)}</span></div>}
                {detail.recargoMonto > 0 && <div className="spread" style={{ marginBottom: 8, fontSize: '.98rem' }}><span className="muted">Recargo{detail.metodoPago === 'combinado' || !detail.recargoPct ? '' : ` (${detail.recargoPct}%)`}</span><span>+ {formatMoney(detail.recargoMonto)}</span></div>}
                <div className="pos-total" style={{ marginTop: 4 }}><span>Total</span><span>{formatMoney(detail.total)}</span></div>
              </div>

              <div className="ticket-actions">
                <button className="btn btn-ghost btn-block" onClick={() => window.print()}>🖨️ Imprimir</button>
                <button className="btn btn-primary btn-block" onClick={() => setDetail(null)}>Cerrar</button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </AdminLayout>
  );
};

export default Sales;
