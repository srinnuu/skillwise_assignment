const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DBFILE = process.env.DATABASE_FILE || path.join(__dirname, '..', '..', 'db', 'database.sqlite');
const dbDir = path.dirname(DBFILE);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new Database(DBFILE);

const init = `
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  unit TEXT,
  category TEXT,
  brand TEXT,
  stock INTEGER DEFAULT 0,
  status TEXT DEFAULT 'In Stock',
  image TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_name_lower ON products(LOWER(name));

CREATE TABLE IF NOT EXISTS inventory_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  productId INTEGER NOT NULL,
  oldStock INTEGER,
  newStock INTEGER,
  changedBy TEXT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(productId) REFERENCES products(id) ON DELETE CASCADE
);
`;
db.exec(init);
console.log('Migrations applied to', DBFILE);
db.close();
