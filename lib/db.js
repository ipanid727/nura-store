const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

let pool;
let schemaReady = false;

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL belum diisi. Tambahkan connection string Supabase di Vercel Environment Variables.');
  }

  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000
    });
  }
  return pool;
}

async function query(text, params = []) {
  await ensureSchema();
  return getPool().query(text, params);
}

async function rawQuery(text, params = []) {
  return getPool().query(text, params);
}

async function ensureSchema() {
  if (schemaReady) return;

  const client = await getPool().connect();
  try {
    await client.query('begin');

    await client.query(`
      create table if not exists users (
        id bigserial primary key,
        name text not null,
        email text unique not null,
        password_hash text not null,
        role text not null check (role in ('admin', 'kasir', 'gudang')),
        is_active boolean default true,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      create table if not exists categories (
        id bigserial primary key,
        name text unique not null,
        created_at timestamptz default now()
      );

      create table if not exists warehouses (
        id bigserial primary key,
        code text unique not null,
        name text not null,
        address text,
        created_at timestamptz default now()
      );

      create table if not exists products (
        id bigserial primary key,
        sku text unique not null,
        barcode text unique,
        name text not null,
        category_id bigint references categories(id) on delete set null,
        unit text default 'pcs',
        cost_price numeric(14,2) default 0,
        sell_price numeric(14,2) default 0,
        min_stock numeric(14,2) default 0,
        is_active boolean default true,
        created_at timestamptz default now(),
        updated_at timestamptz default now()
      );

      create table if not exists stock (
        id bigserial primary key,
        product_id bigint references products(id) on delete cascade,
        warehouse_id bigint references warehouses(id) on delete cascade,
        qty numeric(14,2) default 0,
        updated_at timestamptz default now(),
        unique(product_id, warehouse_id)
      );

      create table if not exists stock_movements (
        id bigserial primary key,
        movement_type text not null,
        product_id bigint references products(id) on delete set null,
        warehouse_id bigint references warehouses(id) on delete set null,
        to_warehouse_id bigint references warehouses(id) on delete set null,
        qty numeric(14,2) not null,
        reference text,
        note text,
        user_id bigint references users(id) on delete set null,
        created_at timestamptz default now()
      );

      create table if not exists customers (
        id bigserial primary key,
        name text not null,
        phone text,
        email text,
        address text,
        created_at timestamptz default now()
      );

      create table if not exists suppliers (
        id bigserial primary key,
        name text not null,
        phone text,
        email text,
        address text,
        created_at timestamptz default now()
      );

      create table if not exists sales (
        id bigserial primary key,
        invoice_no text unique not null,
        customer_name text default 'Pelanggan Umum',
        subtotal numeric(14,2) default 0,
        discount numeric(14,2) default 0,
        tax numeric(14,2) default 0,
        grand_total numeric(14,2) default 0,
        paid_amount numeric(14,2) default 0,
        change_amount numeric(14,2) default 0,
        payment_method text default 'cash',
        warehouse_id bigint references warehouses(id) on delete set null,
        user_id bigint references users(id) on delete set null,
        created_at timestamptz default now()
      );

      create table if not exists sale_items (
        id bigserial primary key,
        sale_id bigint references sales(id) on delete cascade,
        product_id bigint references products(id) on delete set null,
        qty numeric(14,2) not null,
        price numeric(14,2) not null,
        cost numeric(14,2) default 0,
        subtotal numeric(14,2) default 0,
        created_at timestamptz default now()
      );

      create table if not exists purchases (
        id bigserial primary key,
        po_no text unique not null,
        supplier_name text default 'Supplier Umum',
        subtotal numeric(14,2) default 0,
        status text default 'received',
        warehouse_id bigint references warehouses(id) on delete set null,
        user_id bigint references users(id) on delete set null,
        created_at timestamptz default now()
      );

      create table if not exists purchase_items (
        id bigserial primary key,
        purchase_id bigint references purchases(id) on delete cascade,
        product_id bigint references products(id) on delete set null,
        qty numeric(14,2) not null,
        cost numeric(14,2) not null,
        subtotal numeric(14,2) default 0,
        created_at timestamptz default now()
      );

      create table if not exists app_settings (
        key text primary key,
        value text,
        updated_at timestamptz default now()
      );
    `);

    await seedData(client);
    await client.query('commit');
    schemaReady = true;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

async function seedData(client) {
  const userCount = await client.query('select count(*)::int as count from users');
  if (userCount.rows[0].count === 0) {
    const adminHash = await bcrypt.hash('admin123', 10);
    const kasirHash = await bcrypt.hash('kasir123', 10);
    const gudangHash = await bcrypt.hash('gudang123', 10);
    await client.query(
      `insert into users (name, email, password_hash, role) values
       ($1, $2, $3, 'admin'),
       ($4, $5, $6, 'kasir'),
       ($7, $8, $9, 'gudang')`,
      ['Owner Nura Store', 'admin@nura.store', adminHash, 'Kasir Nura Store', 'kasir@nura.store', kasirHash, 'Admin Gudang', 'gudang@nura.store', gudangHash]
    );
  }

  const categoryCount = await client.query('select count(*)::int as count from categories');
  if (categoryCount.rows[0].count === 0) {
    await client.query(`insert into categories (name) values ('Makanan'), ('Minuman'), ('Kebutuhan Harian'), ('Perawatan')`);
  }

  const warehouseCount = await client.query('select count(*)::int as count from warehouses');
  if (warehouseCount.rows[0].count === 0) {
    await client.query(`insert into warehouses (code, name, address) values ('UTM', 'Gudang Utama', 'Nura Store'), ('TOKO', 'Etalase Toko', 'Area Kasir')`);
  }

  const productCount = await client.query('select count(*)::int as count from products');
  if (productCount.rows[0].count === 0) {
    const categories = await client.query('select id, name from categories');
    const cat = Object.fromEntries(categories.rows.map((row) => [row.name, row.id]));
    const products = [
      ['NS-001', '8991001000011', 'Beras Premium 5 Kg', cat['Kebutuhan Harian'], 'pcs', 62000, 72000, 10],
      ['NS-002', '8991001000028', 'Minyak Goreng 1 Liter', cat['Kebutuhan Harian'], 'pcs', 14500, 17500, 12],
      ['NS-003', '8991001000035', 'Gula Pasir 1 Kg', cat['Kebutuhan Harian'], 'pcs', 13500, 16500, 10],
      ['NS-004', '8991001000042', 'Kopi Susu Sachet', cat['Minuman'], 'pcs', 1200, 2000, 50],
      ['NS-005', '8991001000059', 'Air Mineral 600 ml', cat['Minuman'], 'pcs', 2300, 3500, 48],
      ['NS-006', '8991001000066', 'Mi Instan Goreng', cat['Makanan'], 'pcs', 2600, 3500, 60],
      ['NS-007', '8991001000073', 'Sabun Mandi 70 gr', cat['Perawatan'], 'pcs', 2900, 4500, 20],
      ['NS-008', '8991001000080', 'Pasta Gigi 120 gr', cat['Perawatan'], 'pcs', 9200, 12500, 15]
    ];

    for (const product of products) {
      await client.query(
        `insert into products (sku, barcode, name, category_id, unit, cost_price, sell_price, min_stock)
         values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        product
      );
    }

    const warehouses = await client.query('select id, code from warehouses');
    const wh = Object.fromEntries(warehouses.rows.map((row) => [row.code, row.id]));
    const allProducts = await client.query('select id from products order by id asc');
    const seedQty = [30, 40, 35, 120, 96, 150, 45, 35];
    for (let index = 0; index < allProducts.rows.length; index++) {
      await client.query(
        `insert into stock (product_id, warehouse_id, qty) values ($1, $2, $3), ($1, $4, $5)
         on conflict (product_id, warehouse_id) do nothing`,
        [allProducts.rows[index].id, wh.UTM, seedQty[index], wh.TOKO, Math.floor(seedQty[index] / 2)]
      );
    }
  }

  const customerCount = await client.query('select count(*)::int as count from customers');
  if (customerCount.rows[0].count === 0) {
    await client.query(`insert into customers (name, phone, address) values ('Pelanggan Umum', '-', '-'), ('Member Nura', '081234567890', 'Indonesia')`);
  }

  const supplierCount = await client.query('select count(*)::int as count from suppliers');
  if (supplierCount.rows[0].count === 0) {
    await client.query(`insert into suppliers (name, phone, address) values ('Supplier Utama', '021000000', 'Jakarta'), ('Distributor Harian', '022000000', 'Bandung')`);
  }
}

async function withTransaction(callback) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const result = await callback(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  getPool,
  query,
  rawQuery,
  ensureSchema,
  withTransaction
};
