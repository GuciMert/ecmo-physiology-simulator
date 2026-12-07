'use strict';
// Runs the engine's own self-test registry (the rows the page shows) and the
// uncertainty analysis shape checks.
const M = require('../model.js');
const T = require('./harness.js');

T.test('self_tests', () => {
  const rows = M.selfTests();
  T.ok(rows.length >= 15, rows.length + ' self-test rows');
  for (const r of rows) {
    T.ok(r.pass, r.id + ': ' + r.name + ' got ' + r.got + ' expected ' + r.expected + ' tol ' + r.tol);
    for (const k of ['id', 'name', 'got', 'expected', 'diff', 'tol', 'pass', 'note']) T.ok(k in r, r.id + ' has ' + k);
  }
});

T.test('scenarios', () => {
  T.ok(M.SCENARIOS.length === 6, 'six scenarios');
  const ids = M.SCENARIOS.map(s => s.id).join(',');
  T.ok(ids === 'heOff,batteryBathOff,coldPrime,crystalloidVsBlood,malposition,lowPrime', 'ids in order: ' + ids);
  for (const s of M.SCENARIOS) T.ok(s.name && s.sentence && s.set && Number.isFinite(s.hours), s.id + ' complete');
});

T.test('headline', () => {
  const h = M.headline(M.defaults());
  T.ok(h.coolRateKPerH > 0 && h.coolRateKPerH < 10, 'cooling rate with heat exchanger off ' + h.coolRateKPerH.toFixed(2) + ' K/h');
  T.ok(h.Sa > 0 && h.Sa <= 1, 'Sa ' + h.Sa.toFixed(3));
  T.ok(h.hctCrystalloid > 0 && h.hctCrystalloid < h.hctBlood, 'crystalloid Hct ' + h.hctCrystalloid.toFixed(3) + ' below blood-prime Hct ' + h.hctBlood.toFixed(3));
});

T.test('uq_shape', () => {
  const u = M.uncertainty(M.defaults(), 400, 1);
  T.ok(u.inputs.length >= 8, u.inputs.length + ' sampled inputs');
  T.ok(u.n === 400, '400 runs');
  for (const k of ['coolRateKPerH', 'Sa', 'hctCrystalloid', 'TpSteady']) {
    const o = u.outputs[k];
    T.ok(o.p5 <= o.p50 && o.p50 <= o.p95, k + ' percentiles ordered (' + o.p5.toFixed(3) + ', ' + o.p50.toFixed(3) + ', ' + o.p95.toFixed(3) + ')');
  }
  const u2 = M.uncertainty(M.defaults(), 400, 1), u3 = M.uncertainty(M.defaults(), 400, 2);
  T.close(u2.outputs.Sa.p50, u.outputs.Sa.p50, 0, 'same seed, same result');
  T.ok(u3.outputs.Sa.p50 !== u.outputs.Sa.p50, 'different seed, different result');
});

T.done();
