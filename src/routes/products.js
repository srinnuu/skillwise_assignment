const express = require('express');
const router = express.Router();
const path = require('path');
const Database = require('better-sqlite3');
const multer = require('multer');
const fs = require('fs');
const { parseCSV } = require('../utils/csvParser');
const fastCsv = require('fast-csv');

const DBFILE = process.env.DATABASE_FILE || path.join(__dirname, '..', '..', 'db', 'database.sqlite');
const db = new Database(DBFILE);

// multer
const upload = multer({ dest: path.join(__dirname, '..', '..', 'uploads') });

// GET /api/products
router.get('/', (req, res) => {
  // optional pagination
  const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  res.json(rows);
});

// GET /api/products/search?name=
router.get('/search', (req, res) => {
  const name = req.query.name || '';
  const q = `%${name}%`.toLowerCase();
  const rows = db.prepare('SELECT * FROM products WHERE LOWER(name) LIKE ? ORDER BY id DESC').all(q);
  res.json(rows);
});

// GET /api/products/:id/history
router.get('/:id/history', (req, res) => {
  const pid = Number(req.params.id);
  if (!pid) return res.status(400).json({ error: 'Invalid id' });
  const rows = db.prepare('SELECT id, productId, oldStock, newStock, changedBy, timestamp FROM inventory_logs WHERE productId = ? ORDER BY timestamp DESC').all(pid);
  res.json(rows);
});

// PUT /api/products/:id
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const { name, unit, category, brand, stock, status, image, changedBy } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const stockNum = Number(stock);
  if (isNaN(stockNum) || stockNum < 0) return res.status(400).json({ error: 'stock must be >= 0' });

  // unique name check (case-insensitive), allow same record
  const exists = db.prepare('SELECT id FROM products WHERE LOWER(name)=LOWER(?) AND id != ?').get(name, id);
  if (exists) return res.status(400).json({ error: 'name must be unique', existingId: exists.id });

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!product) return res.status(404).json({ error: 'Not found' });

  const oldStock = Number(product.stock);

  const stmt = db.prepare(`UPDATE products SET name=?, unit=?, category=?, brand=?, stock=?, status=?, image=?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`);
  stmt.run(name, unit || '', category || '', brand || '', stockNum, status || (stockNum>0 ? 'In Stock' : 'Out of Stock'), image || '', id);

  if (oldStock !== stockNum) {
    db.prepare('INSERT INTO inventory_logs (productId, oldStock, newStock, changedBy) VALUES (?,?,?,?)').run(id, oldStock, stockNum, changedBy || 'admin');
  }

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json(updated);
});

// DELETE /api/products/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ deletedId: id });
});

// POST /api/products/import
router.post('/import', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  try {
    const csvPath = req.file.path;
    const rows = await parseCSV(csvPath, { columns: true, trim: true });
    // expected columns: name,unit,category,brand,stock,status,image
    const added = [];
    const skipped = [];
    const duplicates = [];

    const insert = db.prepare('INSERT INTO products (name,unit,category,brand,stock,status,image) VALUES (?,?,?,?,?,?,?)');
    const getByName = db.prepare('SELECT id FROM products WHERE LOWER(name)=LOWER(?)').get;

    for (const r of rows) {
      if (!r.name) { skipped.push(r); continue; }
      const existing = getByName(r.name);
      if (existing) {
        duplicates.push({ name: r.name, existingId: existing.id });
        continue;
      }
      const stockNum = Number(r.stock) || 0;
      const status = r.status || (stockNum>0 ? 'In Stock' : 'Out of Stock');
      insert.run(r.name, r.unit || '', r.category || '', r.brand || '', stockNum, status, r.image || '');
      added.push(r.name);
    }

    // cleanup uploaded file
    fs.unlinkSync(csvPath);

    res.json({ added: added.length, skipped: skipped.length, duplicates });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Import failed', details: err.message });
  }
});

// GET /api/products/export
router.get('/export', (req, res) => {
  const rows = db.prepare('SELECT id, name, unit, category, brand, stock, status, image, created_at, updated_at FROM products ORDER BY id DESC').all();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="products_export.csv"');

  const ws = fastCsv.format({ headers: true });
  ws.pipe(res);
  for (const r of rows) ws.write(r);
  ws.end();
});

// POST /api/products
router.post('/', (req, res) => {
  const { name, unit, category, brand, stock, status, image } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const exists = db.prepare('SELECT id FROM products WHERE LOWER(name)=LOWER(?)').get(name);
  if (exists) return res.status(400).json({ error: 'exists', existingId: exists.id });

  const stockNum = Number(stock) || 0;
  const st = status || (stockNum>0 ? 'In Stock' : 'Out of Stock');
  const info = db.prepare('INSERT INTO products (name,unit,category,brand,stock,status,image) VALUES (?,?,?,?,?,?,?)').run(name,unit||'',category||'',brand||'',stockNum,st,image||'');
  const created = db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid);
  res.json(created);
});


module.exports = router;
