import { useEffect, useMemo, useState } from 'react';

const apiBase = '/api';

const menu = [
  { key: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { key: 'pos', label: 'Kasir POS', icon: 'cart' },
  { key: 'products', label: 'Produk', icon: 'box' },
  { key: 'stock', label: 'Gudang & Stok', icon: 'warehouse' },
  { key: 'sales', label: 'Penjualan', icon: 'receipt' },
  { key: 'purchases', label: 'Pembelian', icon: 'truck' },
  { key: 'reports', label: 'Laporan', icon: 'chart' },
  { key: 'settings', label: 'Pengaturan', icon: 'settings' }
];

const roleMenu = {
  admin: menu.map((item) => item.key),
  kasir: ['dashboard', 'pos', 'products', 'sales'],
  gudang: ['dashboard', 'products', 'stock', 'purchases']
};

function Icon({ name }) {
  const icons = {
    grid: '◫', cart: '▣', box: '◧', warehouse: '▤', receipt: '≡', truck: '⇄', chart: '◒', settings: '⚙'
  };
  return <span className="icon">{icons[name] || '•'}</span>;
}

function formatMoney(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));
}

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function useApi(token, onLogout) {
  return async function request(path, options = {}) {
    const res = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({ ok: false, message: 'Respons server tidak valid.' }));
    if (res.status === 401 && onLogout) onLogout();
    if (!res.ok || data.ok === false) throw new Error(data.message || 'Terjadi kesalahan.');
    return data;
  };
}

function Login({ onLogin }) {
  const [form, setForm] = useState({ email: 'admin@nura.store', password: 'admin123' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'Login gagal.');
      onLogin(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-wrap">
      <div className="login-visual">
        <div className="brand-pill">Nura Store ERP</div>
        <h1>Operasional toko jadi lebih rapi, online, dan real-time.</h1>
        <p>Kelola kasir, produk, stok gudang, pembelian, penjualan, dan laporan dari device apa pun.</p>
        <div className="login-cards">
          <div><strong>POS</strong><span>Transaksi kasir cepat</span></div>
          <div><strong>Inventory</strong><span>Stok multi gudang</span></div>
          <div><strong>Reports</strong><span>Laporan omzet & laba</span></div>
        </div>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="logo-mark">N</div>
        <h2>Masuk ke Nura Store</h2>
        <p>Gunakan akun demo atau akun yang dibuat oleh Admin.</p>
        {error ? <div className="alert danger">{error}</div> : null}
        <label>Email</label>
        <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="admin@nura.store" />
        <label>Password</label>
        <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} type="password" placeholder="Password" />
        <button className="btn primary full" disabled={loading}>{loading ? 'Memproses...' : 'Login'}</button>
        <div className="demo-box">
          <b>Akun Demo</b>
          <span>Admin: admin@nura.store / admin123</span>
          <span>Kasir: kasir@nura.store / kasir123</span>
          <span>Gudang: gudang@nura.store / gudang123</span>
        </div>
      </form>
    </main>
  );
}

function StatCard({ title, value, note }) {
  return <div className="stat-card"><span>{title}</span><strong>{value}</strong><small>{note}</small></div>;
}

function Layout({ user, active, setActive, children, logout }) {
  const allowed = roleMenu[user.role] || [];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="side-brand"><div className="logo-mark small">N</div><div><strong>Nura Store</strong><span>Online ERP</span></div></div>
        <nav>
          {menu.filter((item) => allowed.includes(item.key)).map((item) => (
            <button key={item.key} className={active === item.key ? 'active' : ''} onClick={() => setActive(item.key)}><Icon name={item.icon} />{item.label}</button>
          ))}
        </nav>
        <div className="side-user">
          <b>{user.name}</b>
          <span>{user.email}</span>
          <em>{user.role.toUpperCase()}</em>
          <button className="btn light" onClick={logout}>Keluar</button>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">Nura Store ERP</span>
            <h1>{menu.find((x) => x.key === active)?.label || 'Dashboard'}</h1>
          </div>
          <div className="top-actions"><span className="online-dot"></span> Online Database</div>
        </header>
        {children}
      </section>
    </div>
  );
}

function Dashboard({ request }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    request('/dashboard').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert danger">{error}</div>;
  if (!data) return <Loading />;

  return (
    <div className="page-grid">
      <div className="stats-grid">
        <StatCard title="Penjualan Hari Ini" value={formatMoney(data.stats.salesToday.total)} note={`${data.stats.salesToday.count} transaksi`} />
        <StatCard title="Penjualan Bulan Ini" value={formatMoney(data.stats.salesMonth.total)} note={`${data.stats.salesMonth.count} transaksi`} />
        <StatCard title="Total Produk" value={formatNumber(data.stats.products)} note="Produk aktif" />
        <StatCard title="Stok Kritis" value={formatNumber(data.stats.lowStock)} note="Perlu restock" />
        <StatCard title="Nilai Stok" value={formatMoney(data.stats.stockValue)} note="Estimasi modal barang" />
      </div>
      <div className="panel two-third">
        <PanelTitle title="Transaksi Terbaru" subtitle="Penjualan terakhir yang masuk ke sistem" />
        <table><thead><tr><th>Invoice</th><th>Pelanggan</th><th>Kasir</th><th>Total</th><th>Waktu</th></tr></thead><tbody>{data.latestSales.map((s) => <tr key={s.id}><td>{s.invoice_no}</td><td>{s.customer_name}</td><td>{s.cashier}</td><td>{formatMoney(s.grand_total)}</td><td>{formatDate(s.created_at)}</td></tr>)}</tbody></table>
      </div>
      <div className="panel one-third">
        <PanelTitle title="Produk Terlaris" subtitle="Berdasarkan jumlah terjual" />
        {data.topProducts.length ? data.topProducts.map((item) => <div className="rank-item" key={item.name}><div><b>{item.name}</b><span>{formatNumber(item.qty)} item</span></div><strong>{formatMoney(item.total)}</strong></div>) : <Empty text="Belum ada penjualan." />}
      </div>
    </div>
  );
}

function PanelTitle({ title, subtitle, action }) {
  return <div className="panel-title"><div><h3>{title}</h3>{subtitle ? <p>{subtitle}</p> : null}</div>{action}</div>;
}

function Loading() { return <div className="loading">Memuat data...</div>; }
function Empty({ text }) { return <div className="empty">{text}</div>; }

function ProductPicker({ products, onPick }) {
  const [q, setQ] = useState('');
  const filtered = products.filter((p) => `${p.sku} ${p.barcode} ${p.name}`.toLowerCase().includes(q.toLowerCase())).slice(0, 12);
  return (
    <div>
      <input className="search-input" placeholder="Cari produk / SKU / barcode" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="product-list">
        {filtered.map((p) => <button key={p.id} onClick={() => onPick(p)}><b>{p.name}</b><span>{p.sku} • Stok {formatNumber(p.total_stock)}</span><strong>{formatMoney(p.sell_price)}</strong></button>)}
      </div>
    </div>
  );
}

function POS({ request }) {
  const [products, setProducts] = useState([]);
  const [lookups, setLookups] = useState({ warehouses: [] });
  const [cart, setCart] = useState([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [customer, setCustomer] = useState('Pelanggan Umum');
  const [paid, setPaid] = useState('');
  const [discount, setDiscount] = useState(0);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    const [p, l] = await Promise.all([request('/products'), request('/lookup')]);
    setProducts(p.data);
    setLookups(l);
    setWarehouseId(l.warehouses.find((w) => w.code === 'TOKO')?.id || l.warehouses[0]?.id || '');
  }
  useEffect(() => { load().catch((err) => setMessage(err.message)); }, []);

  function addItem(product) {
    setCart((old) => {
      const found = old.find((i) => i.product_id === product.id);
      if (found) return old.map((i) => i.product_id === product.id ? { ...i, qty: Number(i.qty) + 1 } : i);
      return [...old, { product_id: product.id, name: product.name, sku: product.sku, qty: 1, price: Number(product.sell_price), stock: Number(product.total_stock) }];
    });
  }

  function updateQty(productId, qty) {
    setCart((old) => old.map((i) => i.product_id === productId ? { ...i, qty: Number(qty || 0) } : i).filter((i) => i.qty > 0));
  }

  const subtotal = cart.reduce((sum, item) => sum + Number(item.qty) * Number(item.price), 0);
  const total = Math.max(subtotal - Number(discount || 0), 0);
  const change = Math.max(Number(paid || 0) - total, 0);

  async function checkout() {
    setMessage('');
    setLoading(true);
    try {
      const res = await request('/sales', {
        method: 'POST',
        body: JSON.stringify({ customer_name: customer, warehouse_id: warehouseId, items: cart, discount: Number(discount || 0), tax: 0, paid_amount: Number(paid || 0), payment_method: 'cash' })
      });
      setMessage(`Transaksi berhasil: ${res.data.invoice_no}`);
      setCart([]); setPaid(''); setDiscount(0);
      await load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pos-grid">
      <div className="panel">
        <PanelTitle title="Pilih Produk" subtitle="Klik produk untuk masuk ke keranjang" />
        <ProductPicker products={products} onPick={addItem} />
      </div>
      <div className="panel cart-panel">
        <PanelTitle title="Keranjang Kasir" subtitle="Transaksi penjualan real-time" />
        {message ? <div className={`alert ${message.includes('berhasil') ? 'success' : 'danger'}`}>{message}</div> : null}
        <div className="form-row"><label>Gudang/Etalase</label><select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>{lookups.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
        <div className="form-row"><label>Pelanggan</label><input value={customer} onChange={(e) => setCustomer(e.target.value)} /></div>
        <div className="cart-list">
          {cart.length ? cart.map((item) => <div className="cart-item" key={item.product_id}><div><b>{item.name}</b><span>{item.sku} • {formatMoney(item.price)}</span></div><input type="number" min="1" value={item.qty} onChange={(e) => updateQty(item.product_id, e.target.value)} /><strong>{formatMoney(item.qty * item.price)}</strong></div>) : <Empty text="Keranjang masih kosong." />}
        </div>
        <div className="summary-box">
          <div><span>Subtotal</span><b>{formatMoney(subtotal)}</b></div>
          <div><span>Diskon</span><input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
          <div className="grand"><span>Total</span><b>{formatMoney(total)}</b></div>
          <div><span>Bayar</span><input type="number" value={paid} onChange={(e) => setPaid(e.target.value)} /></div>
          <div><span>Kembali</span><b>{formatMoney(change)}</b></div>
        </div>
        <button className="btn primary full" disabled={!cart.length || loading} onClick={checkout}>{loading ? 'Menyimpan...' : 'Selesaikan Transaksi'}</button>
      </div>
    </div>
  );
}

function Products({ request }) {
  const [products, setProducts] = useState([]);
  const [lookups, setLookups] = useState({ categories: [] });
  const [form, setForm] = useState({ sku: '', barcode: '', name: '', category_id: '', unit: 'pcs', cost_price: 0, sell_price: 0, min_stock: 0 });
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);

  async function load() {
    const [p, l] = await Promise.all([request('/products'), request('/lookup')]);
    setProducts(p.data); setLookups(l);
  }
  useEffect(() => { load().catch((err) => setMessage(err.message)); }, []);

  function edit(product) {
    setEditing(product.id);
    setForm({ sku: product.sku, barcode: product.barcode || '', name: product.name, category_id: product.category_id || '', unit: product.unit || 'pcs', cost_price: product.cost_price, sell_price: product.sell_price, min_stock: product.min_stock });
  }

  async function save(e) {
    e.preventDefault();
    setMessage('');
    try {
      await request('/products', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(editing ? { id: editing, ...form } : form) });
      setMessage(editing ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.');
      setEditing(null);
      setForm({ sku: '', barcode: '', name: '', category_id: '', unit: 'pcs', cost_price: 0, sell_price: 0, min_stock: 0 });
      await load();
    } catch (err) { setMessage(err.message); }
  }

  async function remove(id) {
    if (!confirm('Hapus produk ini dari daftar aktif?')) return;
    try { await request(`/products?id=${id}`, { method: 'DELETE' }); await load(); } catch (err) { setMessage(err.message); }
  }

  return (
    <div className="page-grid">
      <div className="panel one-third">
        <PanelTitle title={editing ? 'Edit Produk' : 'Tambah Produk'} subtitle="Master data barang" />
        {message ? <div className="alert info">{message}</div> : null}
        <form className="stack-form" onSubmit={save}>
          <label>SKU</label><input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
          <label>Barcode</label><input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
          <label>Nama Produk</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <label>Kategori</label><select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}><option value="">Pilih kategori</option>{lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <label>Satuan</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          <label>Harga Modal</label><input type="number" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} />
          <label>Harga Jual</label><input type="number" value={form.sell_price} onChange={(e) => setForm({ ...form, sell_price: e.target.value })} />
          <label>Minimal Stok</label><input type="number" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} />
          <button className="btn primary full">{editing ? 'Simpan Perubahan' : 'Tambah Produk'}</button>
          {editing ? <button type="button" className="btn light full" onClick={() => { setEditing(null); setForm({ sku: '', barcode: '', name: '', category_id: '', unit: 'pcs', cost_price: 0, sell_price: 0, min_stock: 0 }); }}>Batal Edit</button> : null}
        </form>
      </div>
      <div className="panel two-third">
        <PanelTitle title="Daftar Produk" subtitle={`${products.length} produk aktif`} />
        <div className="table-wrap"><table><thead><tr><th>SKU</th><th>Nama</th><th>Kategori</th><th>Stok</th><th>Modal</th><th>Jual</th><th>Aksi</th></tr></thead><tbody>{products.map((p) => <tr key={p.id}><td>{p.sku}</td><td><b>{p.name}</b><br/><small>{p.barcode || '-'}</small></td><td>{p.category_name || '-'}</td><td>{formatNumber(p.total_stock)} {p.unit}</td><td>{formatMoney(p.cost_price)}</td><td>{formatMoney(p.sell_price)}</td><td className="actions"><button onClick={() => edit(p)}>Edit</button><button onClick={() => remove(p.id)}>Hapus</button></td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}

function Stock({ request }) {
  const [stock, setStock] = useState([]);
  const [lookups, setLookups] = useState({ warehouses: [] });
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ type: 'set', product_id: '', warehouse_id: '', qty: 0, note: '' });
  const [message, setMessage] = useState('');

  async function load() {
    const [s, p, l] = await Promise.all([request('/stock'), request('/products'), request('/lookup')]);
    setStock(s.data); setProducts(p.data); setLookups(l);
    setForm((f) => ({ ...f, product_id: f.product_id || p.data[0]?.id || '', warehouse_id: f.warehouse_id || l.warehouses[0]?.id || '' }));
  }
  useEffect(() => { load().catch((err) => setMessage(err.message)); }, []);

  async function submit(e) {
    e.preventDefault();
    try { await request('/stock', { method: 'POST', body: JSON.stringify(form) }); setMessage('Stok berhasil diperbarui.'); await load(); } catch (err) { setMessage(err.message); }
  }

  const grouped = useMemo(() => {
    const map = {};
    stock.forEach((row) => { if (!map[row.product_id]) map[row.product_id] = { product: row, warehouses: [] }; map[row.product_id].warehouses.push(row); });
    return Object.values(map);
  }, [stock]);

  return (
    <div className="page-grid">
      <div className="panel one-third">
        <PanelTitle title="Update Stok" subtitle="Opname / barang masuk / barang keluar" />
        {message ? <div className="alert info">{message}</div> : null}
        <form className="stack-form" onSubmit={submit}>
          <label>Jenis</label><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="set">Set Stok / Opname</option><option value="in">Tambah Stok</option><option value="out">Kurangi Stok</option></select>
          <label>Produk</label><select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>{products.map((p) => <option key={p.id} value={p.id}>{p.sku} - {p.name}</option>)}</select>
          <label>Gudang</label><select value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}>{lookups.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
          <label>Qty</label><input type="number" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
          <label>Catatan</label><textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <button className="btn primary full">Simpan Stok</button>
        </form>
      </div>
      <div className="panel two-third">
        <PanelTitle title="Kartu Stok" subtitle="Stok produk per gudang" />
        <div className="table-wrap"><table><thead><tr><th>Produk</th><th>Gudang</th><th>Total</th><th>Status</th></tr></thead><tbody>{grouped.map(({ product, warehouses }) => { const total = warehouses.reduce((sum, w) => sum + Number(w.qty), 0); return <tr key={product.product_id}><td><b>{product.name}</b><br/><small>{product.sku}</small></td><td>{warehouses.map((w) => <span className="warehouse-pill" key={w.warehouse_id}>{w.warehouse_name}: {formatNumber(w.qty)}</span>)}</td><td>{formatNumber(total)} {product.unit}</td><td>{total <= Number(product.min_stock) ? <span className="badge danger">Stok Kritis</span> : <span className="badge success">Aman</span>}</td></tr>; })}</tbody></table></div>
      </div>
    </div>
  );
}

function Sales({ request }) {
  const [sales, setSales] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { request('/sales').then((d) => setSales(d.data)).catch((err) => setError(err.message)); }, []);
  if (error) return <div className="alert danger">{error}</div>;
  if (!sales) return <Loading />;
  return <div className="panel"><PanelTitle title="Riwayat Penjualan" subtitle="100 transaksi terbaru" /><div className="table-wrap"><table><thead><tr><th>Invoice</th><th>Pelanggan</th><th>Gudang</th><th>Kasir</th><th>Total</th><th>Bayar</th><th>Kembali</th><th>Waktu</th></tr></thead><tbody>{sales.map((s) => <tr key={s.id}><td>{s.invoice_no}</td><td>{s.customer_name}</td><td>{s.warehouse_name}</td><td>{s.cashier}</td><td>{formatMoney(s.grand_total)}</td><td>{formatMoney(s.paid_amount)}</td><td>{formatMoney(s.change_amount)}</td><td>{formatDate(s.created_at)}</td></tr>)}</tbody></table></div></div>;
}

function Purchases({ request }) {
  const [products, setProducts] = useState([]);
  const [lookups, setLookups] = useState({ warehouses: [] });
  const [items, setItems] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [form, setForm] = useState({ supplier_name: 'Supplier Umum', warehouse_id: '' });
  const [message, setMessage] = useState('');

  async function load() {
    const [p, l, po] = await Promise.all([request('/products'), request('/lookup'), request('/purchases')]);
    setProducts(p.data); setLookups(l); setPurchases(po.data);
    setForm((f) => ({ ...f, warehouse_id: f.warehouse_id || l.warehouses[0]?.id || '' }));
  }
  useEffect(() => { load().catch((err) => setMessage(err.message)); }, []);

  function add(product) {
    setItems((old) => old.find((i) => i.product_id === product.id) ? old.map((i) => i.product_id === product.id ? { ...i, qty: Number(i.qty) + 1 } : i) : [...old, { product_id: product.id, name: product.name, qty: 1, cost: Number(product.cost_price) }]);
  }
  const total = items.reduce((sum, i) => sum + Number(i.qty) * Number(i.cost), 0);
  async function save() {
    try { const res = await request('/purchases', { method: 'POST', body: JSON.stringify({ ...form, items }) }); setMessage(`Pembelian diterima: ${res.data.po_no}`); setItems([]); await load(); } catch (err) { setMessage(err.message); }
  }

  return (
    <div className="page-grid">
      <div className="panel one-third">
        <PanelTitle title="Input Pembelian" subtitle="Barang masuk ke gudang" />
        {message ? <div className="alert info">{message}</div> : null}
        <div className="stack-form">
          <label>Supplier</label><input value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} />
          <label>Gudang Tujuan</label><select value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}>{lookups.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        </div>
        <ProductPicker products={products} onPick={add} />
      </div>
      <div className="panel two-third">
        <PanelTitle title="Keranjang Pembelian" subtitle="Qty dan harga modal" />
        {items.length ? <div className="cart-list">{items.map((i) => <div className="cart-item" key={i.product_id}><div><b>{i.name}</b></div><input type="number" value={i.qty} min="1" onChange={(e) => setItems(items.map((x) => x.product_id === i.product_id ? { ...x, qty: e.target.value } : x))} /><input type="number" value={i.cost} onChange={(e) => setItems(items.map((x) => x.product_id === i.product_id ? { ...x, cost: e.target.value } : x))} /><strong>{formatMoney(i.qty * i.cost)}</strong></div>)}</div> : <Empty text="Belum ada item pembelian." />}
        <div className="summary-box"><div className="grand"><span>Total Pembelian</span><b>{formatMoney(total)}</b></div></div>
        <button className="btn primary" disabled={!items.length} onClick={save}>Terima Barang</button>
        <hr />
        <PanelTitle title="Riwayat Pembelian" subtitle="100 pembelian terbaru" />
        <div className="table-wrap"><table><thead><tr><th>PO</th><th>Supplier</th><th>Gudang</th><th>Total</th><th>Waktu</th></tr></thead><tbody>{purchases.map((p) => <tr key={p.id}><td>{p.po_no}</td><td>{p.supplier_name}</td><td>{p.warehouse_name}</td><td>{formatMoney(p.subtotal)}</td><td>{formatDate(p.created_at)}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}

function Reports({ request }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { request('/reports').then(setData).catch((err) => setError(err.message)); }, []);
  if (error) return <div className="alert danger">{error}</div>;
  if (!data) return <Loading />;
  return (
    <div className="page-grid">
      <div className="stats-grid full-span">
        <StatCard title="Revenue 30 Hari" value={formatMoney(data.profit.revenue)} note="Total omzet" />
        <StatCard title="Estimasi Laba Kotor" value={formatMoney(data.profit.gross_profit)} note="Harga jual - modal" />
        <StatCard title="Stok Kritis" value={formatNumber(data.lowStock.length)} note="Item perlu restock" />
      </div>
      <div className="panel one-half"><PanelTitle title="Penjualan Harian" subtitle="Ringkasan 30 hari" /><table><thead><tr><th>Tanggal</th><th>Transaksi</th><th>Total</th></tr></thead><tbody>{data.dailySales.map((d) => <tr key={d.date}><td>{new Date(d.date).toLocaleDateString('id-ID')}</td><td>{d.trx}</td><td>{formatMoney(d.total)}</td></tr>)}</tbody></table></div>
      <div className="panel one-half"><PanelTitle title="Mutasi Stok Terakhir" subtitle="Barang masuk/keluar/penjualan" /><table><thead><tr><th>Jenis</th><th>Produk</th><th>Gudang</th><th>Qty</th><th>Ref</th></tr></thead><tbody>{data.movements.slice(0, 15).map((m) => <tr key={m.id}><td>{m.movement_type}</td><td>{m.product_name}</td><td>{m.warehouse_name}</td><td>{formatNumber(m.qty)}</td><td>{m.reference}</td></tr>)}</tbody></table></div>
      <div className="panel full-span"><PanelTitle title="Daftar Stok Kritis" subtitle="Produk di bawah minimal stok" /><table><thead><tr><th>SKU</th><th>Produk</th><th>Stok</th><th>Minimal</th></tr></thead><tbody>{data.lowStock.map((p) => <tr key={p.sku}><td>{p.sku}</td><td>{p.name}</td><td>{formatNumber(p.total_stock)}</td><td>{formatNumber(p.min_stock)}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function Settings({ request, user }) {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'kasir' });
  const [message, setMessage] = useState('');
  async function load() { const res = await request('/users'); setUsers(res.data); }
  useEffect(() => { load().catch((err) => setMessage(err.message)); }, []);
  async function save(e) {
    e.preventDefault();
    try { await request('/users', { method: 'POST', body: JSON.stringify(form) }); setMessage('User berhasil dibuat.'); setForm({ name: '', email: '', password: '', role: 'kasir' }); await load(); } catch (err) { setMessage(err.message); }
  }
  if (user.role !== 'admin') return <div className="alert danger">Hanya Admin yang dapat membuka pengaturan.</div>;
  return (
    <div className="page-grid">
      <div className="panel one-third">
        <PanelTitle title="Tambah User" subtitle="Akun kasir/gudang/admin" />
        {message ? <div className="alert info">{message}</div> : null}
        <form className="stack-form" onSubmit={save}>
          <label>Nama</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <label>Password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <label>Role</label><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="admin">Admin</option><option value="kasir">Kasir</option><option value="gudang">Gudang</option></select>
          <button className="btn primary full">Buat User</button>
        </form>
      </div>
      <div className="panel two-third"><PanelTitle title="Daftar User" subtitle="User yang bisa login" /><table><thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th></tr></thead><tbody>{users.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.is_active ? 'Aktif' : 'Nonaktif'}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export default function Home() {
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);
  const [active, setActive] = useState('dashboard');
  const [bootError, setBootError] = useState('');

  useEffect(() => {
    const t = localStorage.getItem('nura_token');
    const u = localStorage.getItem('nura_user');
    if (t && u) { setToken(t); setUser(JSON.parse(u)); }
  }, []);

  function onLogin(t, u) {
    localStorage.setItem('nura_token', t);
    localStorage.setItem('nura_user', JSON.stringify(u));
    setToken(t); setUser(u); setActive('dashboard');
  }
  function logout() { localStorage.removeItem('nura_token'); localStorage.removeItem('nura_user'); setToken(''); setUser(null); }
  const request = useApi(token, logout);

  useEffect(() => {
    fetch('/api/health').then((res) => res.json()).then((data) => { if (!data.ok) setBootError(data.message); }).catch((err) => setBootError(err.message));
  }, []);

  if (!user) return <Login onLogin={onLogin} />;

  const allowed = roleMenu[user.role] || [];
  const safeActive = allowed.includes(active) ? active : allowed[0] || 'dashboard';

  return (
    <Layout user={user} active={safeActive} setActive={setActive} logout={logout}>
      {bootError ? <div className="alert danger"><b>Koneksi database belum siap.</b><br />{bootError}<br />Pastikan DATABASE_URL dan JWT_SECRET sudah diisi di Vercel Environment Variables, lalu Redeploy.</div> : null}
      {safeActive === 'dashboard' && <Dashboard request={request} />}
      {safeActive === 'pos' && <POS request={request} />}
      {safeActive === 'products' && <Products request={request} />}
      {safeActive === 'stock' && <Stock request={request} />}
      {safeActive === 'sales' && <Sales request={request} />}
      {safeActive === 'purchases' && <Purchases request={request} />}
      {safeActive === 'reports' && <Reports request={request} />}
      {safeActive === 'settings' && <Settings request={request} user={user} />}
    </Layout>
  );
}
