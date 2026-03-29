const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const filesToCheck = [
  'script.js',
  'netlify/functions/get-results.js',
  'scripts/parse_b2b.js',
  'scripts/test_last_draw.js',
  'scripts/normalize_results_names.js'
];

console.log('Checking JS syntax...');
filesToCheck.forEach(f => {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) {
    console.log(`- SKIP (missing): ${f}`);
    return;
  }
  try {
    const src = fs.readFileSync(p, 'utf8');
    // try to create a Function to detect syntax errors
    new Function(src);
    console.log(`- OK: ${f}`);
  } catch (e) {
    console.error(`- SYNTAX ERROR in ${f}: ${e.message}`);
  }
});

console.log('\nChecking referenced DOM IDs from script.js in index.html...');
const htmlPath = path.join(root, 'index.html');
const jsPath = path.join(root, 'script.js');
if (!fs.existsSync(htmlPath) || !fs.existsSync(jsPath)) {
  console.error('Missing index.html or script.js; aborting DOM ID checks.');
  process.exit(1);
}
const html = fs.readFileSync(htmlPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');

// find getElementById occurrences
const idRegex = /getElementById\(['\"]([a-zA-Z0-9_-]+)['\"]\)/g;
const ids = new Set();
let m;
while ((m = idRegex.exec(js)) !== null) ids.add(m[1]);

// Also check document.querySelector usage for ids (#id)
const qRegex = /querySelector\(['\"]#([a-zA-Z0-9_-]+)['\"]\)/g;
while ((m = qRegex.exec(js)) !== null) ids.add(m[1]);

console.log('Referenced IDs:', [...ids].join(', ') || '(none)');

let missing = [];
[...ids].forEach(id => {
  if (!new RegExp(`id=[\"']${id}[\"']`).test(html)) missing.push(id);
});

if (missing.length) {
  console.error('Missing IDs in index.html:', missing.join(', '));
} else {
  console.log('All referenced IDs exist in index.html.');
}

console.log('\nQuick sanity check complete.');
