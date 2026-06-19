const { query, ensureSchema, withTransaction } = require('../../lib/db');
const { signToken, requireAuth, comparePassword, hashPassword } = require('../../lib/auth');

function money(value) {
  const n = Number(value || 0);
  return Number.isFinite(n) ? n : 0;
}

function send(res, status, body) {
  res.status(status).json(body);
}

function methodNotAllowed(res) {
  send(res, 405, { ok: false, message: 'Metode tidak diizinkan.' });
}

function cleanString(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value).trim();
}

function invoice(prefix) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const rand = Math.floor(Math.random() * 900 + 100);
  return `${prefix}-${date}-${time}${rand}`;
}

async function login(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res);
  await ensureSchema();
  const { email, password } = req.body || {};
  if (!email || !password) return send(res, 400, { ok: false, message: 'Email dan password wajib diisi.' });

  const result = await query('select * from users where lower(email)=lower($1) and is_active=true limit 1', [email]);
  const user = result.rows[0];
  if (!user) return send(res, 401, { ok: false, message: 'Email atau password salah.' });

  const valid = await comparePassword(password, user.password_hash);
  if (!valid) return send(res, 401, { ok: false, message: 'Email atau password salah.' });

  const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  return send(res, 200, { ok: true, token: signToken(publicUser), user: publicUser });
}

async function me(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res);
  const user = requireAuth(req, res);
  if (!user) return;
  return send(res, 200, { ok: true, user });
}

async function health(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res);
  try {
    await ensureSchema();
    const result = await query('select now() as now');
    return send(res, 200, { ok: true, app: process.env.APP_NAME || 'Nura Store ERP', database: 'connected', time: result.rows[0].now });
  } catch (error) {
    return send(res, 500, { ok: false, message: error.message });
  }
}

async function dashboard(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res);
  const user = requireAuth(req, res);
  if (!user) return;

  const [salesToday, salesMonth, products, lowStock, stockValue, latestSales, topProducts] = await Promise.all([
    query(`select coalesce(sum(grand_total),0)::float as total, count(*)::int as count from sales where created_at::date=current_date`),
    query(`select coalesce(sum(grand_total),0)::float as total, count(*)::int as count from sales where date_trunc('month', created_at)=date_trunc('month', now())`),
    query(`select count(*)::int as count from products where is_active=true`),
    query(`select count(*)::int as count from (
      select p.id, coalesce(sum(s.qty),0) as qty, p.min_stock
      from products p left join stock s on s.product_id=p.id
      where p.is_active=true
      group by p.id, p.min_stock
      having coalesce(sum(s.qty),0) <= p.min_stock
    ) x`),
    query(`select coalesce(sum(s.qty * p.cost_price),0)::float as total from stock s join products p on p.id=s.product_id`),
    query(`select s.id, s.invoice_no, s.customer_name, s.grand_total::float, s.created_at, u.name as cashier
           from sales s left join users u on u.id=s.user_id order by s.id desc limit 8`),
    query(`select p.name, coalesce(sum(si.qty),0)::float as qty, coalesce(sum(si.subtotal),0)::float as total
           from sale_items si join products p on p.id=si.product_id
           group by p.name order by qty desc limit 6`)
  ]);

  return send(res, 200, {
    ok: true,
    stats: {
      salesToday: salesToday.rows[0],
      salesMonth: salesMonth.rows[0],
      products: products.rows[0].count,
      lowStock: lowStock.rows[0].count,
      stockValue: stockValue.rows[0].total
    },
    latestSales: latestSales.rows,
    topProducts: topProducts.rows
  });
}

async function products(req, res) {
  const user = requireAuth(req, res);
  if (!user) return;

  if (req.method === 'GET') {
    const search = cleanString(req.query.search || '');
    const params = [];
    let where = 'where p.is_active=true';
    if (search) {
      params.push(`%${search}%`);
      where += ` and (p.name ilike $1 or p.sku ilike $1 or p.barcode ilike $1)`;
    }
    const result = await query(
      `select p.*, c.name as category_name, coalesce(sum(s.qty),0)::float as total_stock
       from products p
       left join categories c on c.id=p.category_id
       left join stock s on s.product_id=p.id
       ${where}
       group by p.id, c.name
       order by p.id desc`,
      params
    );
    return send(res, 200, { ok: true, data: result.rows });
  }

  if (req.method === 'POST') {
    const allowed = requireAuth(req, res, ['admin', 'gudang']);
    if (!allowed) return;
    const body = req.body || {};
    if (!body.sku || !body.name) return send(res, 400, { ok: false, message: 'SKU dan nama produk wajib diisi.' });
    const result = await query(
      `insert into products (sku, barcode, name, category_id, unit, cost_price, sell_price, min_stock)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
      [cleanString(body.sku), cleanString(body.barcode) || null, cleanString(body.name), body.category_id || null, cleanString(body.unit, 'pcs'), money(body.cost_price), money(body.sell_price), money(body.min_stock)]
    );
    const warehouses = await query('select id from warehouses');
    for (const wh of warehouses.rows) {
      await query('insert into stock (product_id, warehouse_id, qty) values ($1,$2,0) on conflict do nothing', [result.rows[0].id, wh.id]);
    }
    return send(res, 201, { ok: true, data: result.rows[0] });
  }

  if (req.method === 'PUT') {
    const allowed = requireAuth(req, res, ['admin', 'gudang']);
    if (!allowed) return;
    const body = req.body || {};
    if (!body.id) return send(res, 400, { ok: false, message: 'ID produk wajib dikirim.' });
    const result = await query(
      `update products set sku=$1, barcode=$2, name=$3, category_id=$4, unit=$5, cost_price=$6, sell_price=$7, min_stock=$8, updated_at=now()
       where id=$9 returning *`,
      [cleanString(body.sku), cleanString(body.barcode) || null, cleanString(body.name), body.category_id || null, cleanString(body.unit, 'pcs'), money(body.cost_price), money(body.sell_price), money(body.min_stock), body.id]
    );
    return send(res, 200, { ok: true, data: result.rows[0] });
  }

  if (req.method === 'DELETE') {
    const allowed = requireAuth(req, res, ['admin']);
    if (!allowed) return;
    const id = req.query.id;
    if (!id) return send(res, 400, { ok: false, message: 'ID produk wajib dikirim.' });
    await query('update products set is_active=false, updated_at=now() where id=$1', [id]);
    return send(res, 200, { ok: true });
  }

  return methodNotAllowed(res);
}

async function lookup(req, res) {
  const user = requireAuth(req, res);
  if (!user) return;
  if (req.method !== 'GET') return methodNotAllowed(res);
  const [categories, warehouses, suppliers, customers] = await Promise.all([
    query('select * from categories order by name'),
    query('select * from warehouses order by id'),
    query('select * from suppliers order by name'),
    query('select * from customers order by name')
  ]);
  return send(res, 200, { ok: true, categories: categories.rows, warehouses: warehouses.rows, suppliers: suppliers.rows, customers: customers.rows });
}

async function stock(req, res) {
  const user = requireAuth(req, res);
  if (!user) return;

  if (req.method === 'GET') {
    const result = await query(
      `select p.id as product_id, p.sku, p.name, p.unit, p.min_stock::float, p.cost_price::float, p.sell_price::float,
              w.id as warehouse_id, w.name as warehouse_name, coalesce(s.qty,0)::float as qty
       from products p
       cross join warehouses w
       left join stock s on s.product_id=p.id and s.warehouse_id=w.id
       where p.is_active=true
       order by p.name asc, w.id asc`
    );
    return send(res, 200, { ok: true, data: result.rows });
  }

  if (req.method === 'POST') {
    const allowed = requireAuth(req, res, ['admin', 'gudang']);
    if (!allowed) return;
    const body = req.body || {};
    if (!body.product_id || !body.warehouse_id) return send(res, 400, { ok: false, message: 'Produk dan gudang wajib dipilih.' });
    const qty = money(body.qty);
    const type = cleanString(body.type, 'adjustment');
    await withTransaction(async (client) => {
      if (type === 'set') {
        await client.query(
          `insert into stock (product_id, warehouse_id, qty, updated_at) values ($1,$2,$3,now())
           on conflict (product_id, warehouse_id) do update set qty=excluded.qty, updated_at=now()`,
          [body.product_id, body.warehouse_id, qty]
        );
        await client.query(
          `insert into stock_movements (movement_type, product_id, warehouse_id, qty, reference, note, user_id)
           values ('opname', $1,$2,$3,$4,$5,$6)`,
          [body.product_id, body.warehouse_id, qty, 'STOCK-SET', cleanString(body.note, 'Stock opname'), user.id]
        );
      } else if (type === 'in') {
        await client.query(
          `insert into stock (product_id, warehouse_id, qty, updated_at) values ($1,$2,$3,now())
           on conflict (product_id, warehouse_id) do update set qty=stock.qty+excluded.qty, updated_at=now()`,
          [body.product_id, body.warehouse_id, qty]
        );
        await client.query(`insert into stock_movements (movement_type, product_id, warehouse_id, qty, reference, note, user_id) values ('in',$1,$2,$3,$4,$5,$6)`, [body.product_id, body.warehouse_id, qty, 'STOCK-IN', cleanString(body.note), user.id]);
      } else if (type === 'out') {
        await client.query(
          `insert into stock (product_id, warehouse_id, qty, updated_at) values ($1,$2,0,now())
           on conflict (product_id, warehouse_id) do update set qty=greatest(stock.qty-$3,0), updated_at=now()`,
          [body.product_id, body.warehouse_id, qty]
        );
        await client.query(`insert into stock_movements (movement_type, product_id, warehouse_id, qty, reference, note, user_id) values ('out',$1,$2,$3,$4,$5,$6)`, [body.product_id, body.warehouse_id, qty, 'STOCK-OUT', cleanString(body.note), user.id]);
      }
    });
    return send(res, 200, { ok: true });
  }

  return methodNotAllowed(res);
}

async function sales(req, res) {
  const user = requireAuth(req, res);
  if (!user) return;

  if (req.method === 'GET') {
    const result = await query(
      `select s.*, u.name as cashier, w.name as warehouse_name
       from sales s left join users u on u.id=s.user_id left join warehouses w on w.id=s.warehouse_id
       order by s.id desc limit 100`
    );
    return send(res, 200, { ok: true, data: result.rows });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return send(res, 400, { ok: false, message: 'Keranjang masih kosong.' });
    if (!body.warehouse_id) return send(res, 400, { ok: false, message: 'Gudang/etalase wajib dipilih.' });

    const result = await withTransaction(async (client) => {
      let subtotal = 0;
      const checkedItems = [];

      for (const item of items) {
        const productResult = await client.query('select id, name, cost_price::float, sell_price::float from products where id=$1 and is_active=true', [item.product_id]);
        const product = productResult.rows[0];
        if (!product) throw new Error('Produk tidak ditemukan.');
        const qty = money(item.qty);
        const price = money(item.price || product.sell_price);
        if (qty <= 0) throw new Error('Qty harus lebih dari 0.');

        const stockResult = await client.query('select coalesce(qty,0)::float as qty from stock where product_id=$1 and warehouse_id=$2', [product.id, body.warehouse_id]);
        const available = stockResult.rows[0] ? money(stockResult.rows[0].qty) : 0;
        if (available < qty) throw new Error(`Stok ${product.name} tidak cukup. Stok tersedia: ${available}.`);

        subtotal += qty * price;
        checkedItems.push({ ...product, qty, price, subtotal: qty * price });
      }

      const discount = money(body.discount);
      const tax = money(body.tax);
      const grandTotal = Math.max(subtotal - discount + tax, 0);
      const paidAmount = money(body.paid_amount);
      const changeAmount = Math.max(paidAmount - grandTotal, 0);
      const invoiceNo = invoice('INV');

      const sale = await client.query(
        `insert into sales (invoice_no, customer_name, subtotal, discount, tax, grand_total, paid_amount, change_amount, payment_method, warehouse_id, user_id)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
        [invoiceNo, cleanString(body.customer_name, 'Pelanggan Umum'), subtotal, discount, tax, grandTotal, paidAmount, changeAmount, cleanString(body.payment_method, 'cash'), body.warehouse_id, user.id]
      );

      for (const item of checkedItems) {
        await client.query(
          `insert into sale_items (sale_id, product_id, qty, price, cost, subtotal) values ($1,$2,$3,$4,$5,$6)`,
          [sale.rows[0].id, item.id, item.qty, item.price, item.cost_price, item.subtotal]
        );
        await client.query('update stock set qty=qty-$1, updated_at=now() where product_id=$2 and warehouse_id=$3', [item.qty, item.id, body.warehouse_id]);
        await client.query(
          `insert into stock_movements (movement_type, product_id, warehouse_id, qty, reference, note, user_id) values ('sale',$1,$2,$3,$4,$5,$6)`,
          [item.id, body.warehouse_id, item.qty, invoiceNo, 'Penjualan kasir', user.id]
        );
      }

      return sale.rows[0];
    });

    return send(res, 201, { ok: true, data: result });
  }

  return methodNotAllowed(res);
}

async function purchases(req, res) {
  const user = requireAuth(req, res, ['admin', 'gudang']);
  if (!user) return;

  if (req.method === 'GET') {
    const result = await query(
      `select p.*, u.name as created_by, w.name as warehouse_name
       from purchases p left join users u on u.id=p.user_id left join warehouses w on w.id=p.warehouse_id
       order by p.id desc limit 100`
    );
    return send(res, 200, { ok: true, data: result.rows });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return send(res, 400, { ok: false, message: 'Item pembelian masih kosong.' });
    if (!body.warehouse_id) return send(res, 400, { ok: false, message: 'Gudang tujuan wajib dipilih.' });

    const result = await withTransaction(async (client) => {
      let subtotal = 0;
      const checkedItems = [];
      for (const item of items) {
        const productResult = await client.query('select id, name, cost_price::float from products where id=$1 and is_active=true', [item.product_id]);
        const product = productResult.rows[0];
        if (!product) throw new Error('Produk tidak ditemukan.');
        const qty = money(item.qty);
        const cost = money(item.cost || product.cost_price);
        if (qty <= 0) throw new Error('Qty pembelian harus lebih dari 0.');
        subtotal += qty * cost;
        checkedItems.push({ ...product, qty, cost, subtotal: qty * cost });
      }
      const poNo = invoice('PO');
      const purchase = await client.query(
        `insert into purchases (po_no, supplier_name, subtotal, status, warehouse_id, user_id) values ($1,$2,$3,'received',$4,$5) returning *`,
        [poNo, cleanString(body.supplier_name, 'Supplier Umum'), subtotal, body.warehouse_id, user.id]
      );
      for (const item of checkedItems) {
        await client.query('insert into purchase_items (purchase_id, product_id, qty, cost, subtotal) values ($1,$2,$3,$4,$5)', [purchase.rows[0].id, item.id, item.qty, item.cost, item.subtotal]);
        await client.query(
          `insert into stock (product_id, warehouse_id, qty, updated_at) values ($1,$2,$3,now())
           on conflict (product_id, warehouse_id) do update set qty=stock.qty+excluded.qty, updated_at=now()`,
          [item.id, body.warehouse_id, item.qty]
        );
        await client.query('update products set cost_price=$1, updated_at=now() where id=$2', [item.cost, item.id]);
        await client.query(`insert into stock_movements (movement_type, product_id, warehouse_id, qty, reference, note, user_id) values ('purchase',$1,$2,$3,$4,$5,$6)`, [item.id, body.warehouse_id, item.qty, poNo, 'Penerimaan pembelian', user.id]);
      }
      return purchase.rows[0];
    });

    return send(res, 201, { ok: true, data: result });
  }

  return methodNotAllowed(res);
}

async function reports(req, res) {
  const user = requireAuth(req, res, ['admin']);
  if (!user) return;
  if (req.method !== 'GET') return methodNotAllowed(res);

  const days = Number(req.query.days || 30);
  const [dailySales, profit, lowStock, movements] = await Promise.all([
    query(
      `select created_at::date as date, count(*)::int as trx, coalesce(sum(grand_total),0)::float as total
       from sales where created_at >= now() - ($1::int || ' days')::interval
       group by created_at::date order by date desc`,
      [days]
    ),
    query(
      `select coalesce(sum((si.price-si.cost)*si.qty),0)::float as gross_profit,
              coalesce(sum(si.subtotal),0)::float as revenue
       from sale_items si join sales s on s.id=si.sale_id
       where s.created_at >= now() - ($1::int || ' days')::interval`,
      [days]
    ),
    query(
      `select p.sku, p.name, p.min_stock::float, coalesce(sum(s.qty),0)::float as total_stock
       from products p left join stock s on s.product_id=p.id
       where p.is_active=true
       group by p.id
       having coalesce(sum(s.qty),0) <= p.min_stock
       order by total_stock asc`
    ),
    query(
      `select sm.*, p.name as product_name, w.name as warehouse_name, tw.name as to_warehouse_name, u.name as user_name
       from stock_movements sm
       left join products p on p.id=sm.product_id
       left join warehouses w on w.id=sm.warehouse_id
       left join warehouses tw on tw.id=sm.to_warehouse_id
       left join users u on u.id=sm.user_id
       order by sm.id desc limit 50`
    )
  ]);

  return send(res, 200, { ok: true, dailySales: dailySales.rows, profit: profit.rows[0], lowStock: lowStock.rows, movements: movements.rows });
}

async function users(req, res) {
  const user = requireAuth(req, res, ['admin']);
  if (!user) return;

  if (req.method === 'GET') {
    const result = await query('select id, name, email, role, is_active, created_at from users order by id asc');
    return send(res, 200, { ok: true, data: result.rows });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    if (!body.name || !body.email || !body.password || !body.role) return send(res, 400, { ok: false, message: 'Nama, email, password, dan role wajib diisi.' });
    const passwordHash = await hashPassword(body.password);
    const result = await query(
      'insert into users (name, email, password_hash, role) values ($1,$2,$3,$4) returning id, name, email, role, is_active, created_at',
      [cleanString(body.name), cleanString(body.email).toLowerCase(), passwordHash, cleanString(body.role)]
    );
    return send(res, 201, { ok: true, data: result.rows[0] });
  }

  return methodNotAllowed(res);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const route = Array.isArray(req.query.route) ? req.query.route.join('/') : '';

  try {
    if (route === 'health') return await health(req, res);
    if (route === 'auth/login') return await login(req, res);
    if (route === 'auth/me') return await me(req, res);
    if (route === 'dashboard') return await dashboard(req, res);
    if (route === 'products') return await products(req, res);
    if (route === 'lookup') return await lookup(req, res);
    if (route === 'stock') return await stock(req, res);
    if (route === 'sales') return await sales(req, res);
    if (route === 'purchases') return await purchases(req, res);
    if (route === 'reports') return await reports(req, res);
    if (route === 'users') return await users(req, res);

    return send(res, 404, { ok: false, message: 'Endpoint tidak ditemukan.' });
  } catch (error) {
    console.error(error);
    return send(res, 500, { ok: false, message: error.message || 'Terjadi kesalahan server.' });
  }
}
