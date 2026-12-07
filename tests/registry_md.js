'use strict';
// Writes docs/parameter-registry.md from src/params.js so the two cannot drift.
const fs = require('fs'), path = require('path');
const P = require('../src/params.js');
const rows = Object.entries(P).map(([k, e]) =>
  `| \`${k}\` | ${e.value} | ${e.unit} | ${e.min} – ${e.max} | ${e.status}${e.uq ? ' (UQ)' : ''} | ${e.source}${e.note ? ' — *' + e.note + '*' : ''} |`);
const md = `# Parameter registry

Generated from \`src/params.js\` by \`node tests/registry_md.js\`; do not edit by hand.
Status: *measured* = taken from a measurement or a device specification; *guideline* = an ELSO value or practice; *estimate* = reasoned from geometry or physics, with the reasoning in the last column. *(UQ)* marks parameters sampled over their range in the uncertainty analysis.

| Key | Value | Unit | Range | Status | Source |
|---|---|---|---|---|---|
${rows.join('\n')}
`;
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'parameter-registry.md'), md);
console.log('parameter-registry.md: ' + rows.length + ' rows');
