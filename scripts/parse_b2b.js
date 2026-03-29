const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, '..', 'theb2blotto.csv');
const outPath = path.join(__dirname, '..', 'results.json');

function isoDateFromDDMMYYYY(d) {
  if (!d) return null;
  const parts = d.split('-').map(s => s.trim());
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  if (yyyy.length === 2) return null;
  return `${yyyy.padStart(4,'0')}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
}

const raw = fs.readFileSync(csvPath, 'utf8');
const lines = raw.split(/\r?\n/);
if (lines.length < 2) {
  console.error('CSV appears empty or unreadable');
  process.exit(1);
}

const header = lines[0].split(',').map(h => h.replace(/"/g,'').trim());
const rows = [];

for (let i = 1; i < lines.length; i++) {
  const line = lines[i];
  if (!line.trim()) continue;
  // Basic CSV split that handles fields surrounded by quotes
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) { cols.push(cur); cur = ''; }
    else cur += ch;
  }
  cols.push(cur);

  // columns by header names
  const name = (cols[1] || '').trim();
  const dateRaw = (cols[2] || '').trim();
  if (!name || !dateRaw) continue;

  // winning numbers are in columns 4..8 (0-based index: 4..8) per header
  const nums = [];
  for (let j = 4; j <= 8; j++) {
    const v = (cols[j] || '').trim();
    if (!v) continue;
    const n = parseInt(v, 10);
    if (!Number.isNaN(n)) nums.push(n);
  }

  // If not found, try later columns (some rows have variable layout)
  if (nums.length === 0) {
    for (let j = 10; j <= 14; j++) {
      const v = (cols[j] || '').trim();
      if (!v) continue;
      const n = parseInt(v, 10);
      if (!Number.isNaN(n)) nums.push(n);
    }
  }

  if (nums.length === 0) continue;

  const iso = isoDateFromDDMMYYYY(dateRaw) || dateRaw;

  rows.push({ date: iso, name: name, winningNumbers: nums });
}

// Remove duplicates (same date + name)
const unique = [];
const seen = new Set();
for (const r of rows) {
  const key = `${r.date}||${r.name}`;
  if (seen.has(key)) continue;
  seen.add(key);
  unique.push(r);
}

// sort by date ascending
unique.sort((a,b) => new Date(a.date) - new Date(b.date));

fs.writeFileSync(outPath, JSON.stringify(unique, null, 2), 'utf8');
console.log('Wrote', outPath, 'entries:', unique.length);
