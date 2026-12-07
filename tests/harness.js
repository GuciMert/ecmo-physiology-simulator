'use strict';
// Tiny test harness: named tests, got/expected/tol lines, non-zero exit on failure.
let failed = 0, passed = 0, current = '';
function report(ok, msg) {
  if (ok) passed++; else failed++;
  console.log((ok ? '  ok   ' : '  FAIL ') + current + ': ' + msg);
}
module.exports = {
  test(name, fn) { current = name; try { fn(); } catch (e) { report(false, 'threw ' + (e && e.stack || e)); } },
  close(got, expected, tol, what) {
    const diff = Math.abs(got - expected);
    report(diff <= tol, what + ' got ' + got + ' expected ' + expected + ' diff ' + diff.toExponential(2) + ' tol ' + tol);
  },
  ok(cond, what) { report(!!cond, what); },
  done() {
    console.log(require('path').basename(process.argv[1]) + ': ' + passed + ' passed, ' + failed + ' failed');
    process.exit(failed ? 1 : 0);
  }
};
