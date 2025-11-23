const Database = require('better-sqlite3');
const path = require('path');

const DBFILE = process.env.DATABASE_FILE || path.join(__dirname, '..', '..', 'db', 'database.sqlite');
const db = new Database(DBFILE);

const sample = [
  { name: 'Apple iPhone Case', unit: 'pcs', category: 'Accessories', brand: 'Generic', stock: 25, status: 'In Stock', image: '' },
  { name: 'USB-C Cable 1m', unit: 'pcs', category: 'Cables', brand: 'Anker', stock: 0, status: 'Out of Stock', image: '' },
  { name: 'Wireless Mouse', unit: 'pcs', category: 'Peripherals', brand: 'Logi', stock: 12, status: 'In Stock', image: '' }
];

const insert = db.prepare(`INSERT OR IGNORE INTO products (name,unit,category,brand,stock,status,image) VALUES (@name,@unit,@category,@brand,@stock,@status,@image)`);
const insertMany = db.transaction((rows) => {
  for (const r of rows) insert.run(r);
});
insertMany(sample);

console.log('Seed done');
db.close();
