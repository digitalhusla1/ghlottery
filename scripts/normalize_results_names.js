const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'results.json');
const backup = path.join(__dirname, '..', 'results.json.canonicalized.bak');

const CANONICAL_DRAW_NAMES = [
  "B2B Saturday",
  "National Weekly Lotto",
  "Noon Rush Saturday",
  "NLA VAG Saturday",
  "B2B Friday",
  "Friday Bonanza",
  "Noon Rush Friday",
  "NLA VAG Friday",
  "B2B Thursday",
  "Fortune Thursday",
  "Noon Rush Thursday",
  "NLA VAG Thursday",
  "B2B Wednesday",
  "Mid Week",
  "VAG West",
  "Noon Rush Wednesday",
  "NLA VAG Wednesday",
  "B2B Tuesday",
  "Lucky Tuesday",
  "VAG East",
  "Noon Rush Tuesday",
  "NLA VAG Tuesday",
  "B2B Monday",
  "Monday Special",
  "Noon Rush Monday",
  "NLA VAG Monday",
  "Sunday International",
  "Sunday Special",
  "Sunday Aseda"
];

function normalizeDrawName(raw) {
  if (!raw) return raw;
  const s = String(raw).trim();
  const lower = s.toLowerCase();
  for (const cand of CANONICAL_DRAW_NAMES) {
    const candLower = cand.toLowerCase();
    if (lower === candLower || lower.includes(candLower) || candLower.includes(lower)) return cand;
  }
  const targetTokens = lower.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  let best = { score: 0, name: s };
  for (const cand of CANONICAL_DRAW_NAMES) {
    const tokens = cand.toLowerCase().split(/\s+/);
    let score = 0;
    for (const t of tokens) if (targetTokens.includes(t)) score++;
    if (score > best.score) best = { score, name: cand };
  }
  return best.score > 0 ? best.name : s;
}

const raw = fs.readFileSync(file, 'utf8');
const data = JSON.parse(raw);
if (!Array.isArray(data)) {
  console.error('results.json must be an array'); process.exit(1);
}
fs.copyFileSync(file, backup);
let updated = 0;
for (const rec of data) {
  const name = rec.game || rec.drawName || rec.name || rec.gameName || rec.title;
  const normalized = normalizeDrawName(name);
  if (normalized && normalized !== name) {
    rec.game = normalized;
    updated++;
  } else if (normalized && !rec.game) {
    rec.game = normalized;
  }
}
fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
console.log('Canonicalized', updated, 'records. Backup at', backup);
