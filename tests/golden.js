'use strict';
// Default outputs against a stored snapshot. `node tests/golden.js --write` refreshes it.
const fs = require('fs'), path = require('path');
const M = require('../model.js');
const file = path.join(__dirname, 'golden.json');
const now = M.golden();
if (process.argv.includes('--write')) {
  fs.writeFileSync(file, JSON.stringify(now, null, 1));
  console.log('golden.json written: ' + Object.keys(now).length + ' values');
  process.exit(0);
}
const ref = JSON.parse(fs.readFileSync(file, 'utf8'));
let failed = 0, n = 0;
for (const k of Object.keys(ref)) {
  n++;
  const a = now[k], b = ref[k];
  const tol = 1e-9 * Math.max(1e-3, Math.abs(b));
  if (!(k in now) || Math.abs(a - b) > tol) { failed++; console.log('FAIL ' + k + ': ' + a + ' vs ' + b); }
}
for (const k of Object.keys(now)) if (!(k in ref)) { failed++; console.log('FAIL new key not in snapshot: ' + k); }
console.log('golden: ' + n + ' values, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
