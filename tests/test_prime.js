'use strict';
const M = require('../model.js');
const T = require('./harness.js');

T.test('mass_conservation', () => {
  const p = M.defaults(); p.primeHct = 0.35;
  const r = M.prime(p);
  T.close(r.hct * (r.VbloodMl + r.VprimeMl), p.hctPatient * r.VbloodMl + 0.35 * r.VprimeMl, 1e-12, 'mL red cells before and after');
});

T.test('no_prime', () => {
  T.close(M.mixHct(0.45, 255, 0, 0), 0.45, 1e-12, 'haematocrit unchanged with no prime');
});

T.test('same_hct', () => {
  const p = M.defaults(); p.primeHct = p.hctPatient;
  T.close(M.prime(p).hct, p.hctPatient, 1e-12, 'haematocrit unchanged when prime matches patient');
});

T.test('clamp', () => {
  const p = M.defaults(); p.hctPatient = 0.9;
  const rd = M.read(p);
  T.ok(rd.clamped.includes('hctPatient'), 'hctPatient reported clamped');
  T.close(M.prime(p).hct <= 0.65, 1, 0, 'result uses the clamped value');
});

T.test('elso_table', () => {
  T.close(100 / M.tubingResistance(0.25), 2.5, 1e-9, 'L/min through 1 m of 1/4 inch at 100 mmHg');
  T.close(100 / M.tubingResistance(0.1875), 1.2, 1e-9, 'L/min through 1 m of 3/16 inch at 100 mmHg');
  T.close(100 / M.tubingResistance(0.375), 5, 1e-9, 'L/min through 1 m of 3/8 inch at 100 mmHg');
});

T.test('suction_flag', () => {
  const p = M.defaults();
  const c = M.circuitPressures(p, 3.5 * p.cannulaFlowAt100MmHgLPerMin);
  T.ok(c.overSuction === true, 'drainage pressure ' + c.drainMmHg.toFixed(0) + ' mmHg beyond the suction limit');
  const c2 = M.circuitPressures(p, 0.36);
  T.ok(c2.overSuction === false && c2.overOutlet === false, 'default flow within limits (' + c2.drainMmHg.toFixed(0) + ', ' + c2.returnMmHg.toFixed(0) + ' mmHg)');
});

T.test('flow_for_target', () => {
  const p = M.defaults(); p.recircFraction = 0;
  const f = M.flowForTarget(p, 0.80);
  T.ok(f.reachable === true, 'target reachable at ' + f.QLPerMin.toFixed(3) + ' L/min');
  const q = Object.assign({}, p); q.pumpFlowMlPerKgMin = f.QLPerMin * 1e3 / p.massKg;
  T.ok(M.oxygen(q).Sa >= 0.80 - 1e-9, 'Sa at that flow ' + M.oxygen(q).Sa.toFixed(4));
  p.cannulaFlowAt100MmHgLPerMin = 0.3; p.cardiacOutputMlPerKgMin = M.PARAMS.cardiacOutputMlPerKgMin.max; p.vo2MlPerKgMin = M.PARAMS.vo2MlPerKgMin.max;
  const g = M.flowForTarget(p, 0.999), m = M.maxFlow(p);
  T.ok(g.limit === 'drainage' && Math.abs(g.QLPerMin - m.QLPerMin) < 1e-9, 'limit is drainage at the last usable flow (got ' + g.limit + ' ' + g.QLPerMin.toFixed(2) + ', maxFlow ' + m.QLPerMin.toFixed(2) + ')');
});

T.test('cannula_range', () => {
  const p = M.defaults();
  T.ok(M.circuitPressures(p, 0.8).overCannulaRange === true, '0.8 L/min is beyond the measured 13 Fr range');
  T.ok(M.circuitPressures(p, 0.36).overCannulaRange === false, '0.36 L/min is within it');
  p.recircFraction = 0.42;
  const f = M.flowForTarget(p, 0.95);
  T.ok(f.limit === 'recirculation' && f.reachable === false, 'a saturation that falls with flow is reported as limited by recirculation (got ' + f.limit + ' at ' + f.QLPerMin.toFixed(2) + ' L/min)');
  let best = 0; for (let Q = 0.01; Q < 0.76; Q += 0.01) best = Math.max(best, M.oxygen(Object.assign({}, p, { pumpFlowMlPerKgMin: Q * 1000 / p.massKg })).Sa);
  T.close(M.oxygen(Object.assign({}, p, { pumpFlowMlPerKgMin: f.QLPerMin * 1000 / p.massKg })).Sa, best, 1e-9, 'the flow returned is the one with the highest saturation');
  const c = Object.assign({}, M.defaults(), { massKg: 3.2, recircFraction: 0, cardiacOutputMlPerKgMin: M.PARAMS.cardiacOutputMlPerKgMin.max, vo2MlPerKgMin: M.PARAMS.vo2MlPerKgMin.max });
  const g = M.flowForTarget(c, 0.999), m = M.maxFlow(c);
  T.ok(g.limit === m.limit && Math.abs(g.QLPerMin - m.QLPerMin) < 1e-9, 'at a pressure or range limit flowForTarget returns the same flow as maxFlow (' + g.limit + ' ' + g.QLPerMin.toFixed(2) + ' vs ' + m.limit + ' ' + m.QLPerMin.toFixed(2) + ')');
});

T.test('max_flow', () => {
  const p = M.defaults();
  const m = M.maxFlow(p);
  const cap = M.PARAMS.pumpFlowMlPerKgMin.max * p.massKg / 1000;
  T.ok(m.QLPerMin <= cap + 1e-9, 'largest usable flow ' + m.QLPerMin.toFixed(3) + ' L/min never exceeds the registry cap ' + cap.toFixed(3));
  T.ok(m.limit === 'cannula', 'at 3 kg the measured cannula range binds first (got ' + m.limit + ')');
  const q = Object.assign({}, p, { massKg: 1.5, cannulaMaxFlowLPerMin: 1.5, cannulaFlowAt100MmHgLPerMin: 1.2, returnFlowAt100MmHgLPerMin: 1.0 });
  const m2 = M.maxFlow(q);
  T.ok(m2.limit === 'range' && Math.abs(m2.QLPerMin - M.PARAMS.pumpFlowMlPerKgMin.max * 1.5 / 1000) < 1e-9, 'a small neonate with a large cannula is stopped by the registry range (got ' + m2.limit + ' at ' + m2.QLPerMin.toFixed(3) + ')');
  const f = M.flowForTarget(Object.assign({}, q, { massKg: 1.7, recircFraction: 0.02, cardiacOutputMlPerKgMin: M.PARAMS.cardiacOutputMlPerKgMin.max, vo2MlPerKgMin: M.PARAMS.vo2MlPerKgMin.max }), 0.999);
  T.ok(f.limit === 'range' && f.reachable === false, 'flowForTarget reports the same limit (got ' + f.limit + ')');
  const f3 = M.flowForTarget(p, 0.80);
  T.ok(f3.QLPerMin <= cap + 1e-9, 'flowForTarget never returns a flow above the registry cap');
});

T.test('oxygen_uses_prime', () => {
  const p = M.defaults();
  const o = M.oxygen(p);
  T.close(o.hbGPerDl, M.prime(p).hbGPerDl, 1e-12, 'g/dL haemoglobin after dilution feeds the oxygen balance');
});

T.test('default_ratio_printed', () => {
  const r = M.prime(M.defaults());
  console.log('    prime ' + r.VprimeMl.toFixed(0) + ' mL vs blood ' + r.VbloodMl.toFixed(0) + ' mL, ratio ' + r.ratio.toFixed(2) +
    '; Hct after crystalloid ' + (100 * r.hctAfter.crystalloid).toFixed(1) + ' %, after blood prime ' + (100 * r.hctAfter.blood).toFixed(1) + ' %');
  T.ok(true, 'printed');
});

T.done();
