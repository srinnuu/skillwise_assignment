const fs = require('fs');
const parse = require('csv-parse');

function parseCSV(filePath, opts = { columns: true, trim: true }) {
  return new Promise((resolve, reject) => {
    const rows = [];
    fs.createReadStream(filePath)
      .pipe(parse(opts))
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', (err) => reject(err));
  });
}

module.exports = { parseCSV };
