'use strict';
const M = require('../model.js');
const T = require('./harness.js');

T.test('vapour_37', () => {
  const g = M.satVapourDensity(37) * 1000;
  T.close(g, 43.9, 0.02 * 43.9, 'g/m3 saturated water vapour at 37 C');
});

T.test('gas_off', () => {
  const p = M.defaults(); p.gasToBloodRatio = 0;
  T.close(M.gasHeatLossW(37, p), 0, 0, 'W with no sweep gas');
});

T.test('single_node_analytic', () => {
  const p = M.defaults(); p.pumpFlowMlPerKgMin = 0; p.warmerOn = 0; p.gasToBloodRatio = 0; p.heOn = 0;
  const si = M.read(p).si;
  const Tinf = si.roomC + si.metabolicW / si.patientUA;
  const exact = Tinf + (37 - Tinf) * Math.exp(-si.patientUA * 3600 / si.Cp);
  const r = M.thermalRun(p, { hours: 1, dt: 1 });
  T.close(r.Tp[r.Tp.length - 1], exact, 1e-6 * Math.abs(exact), 'C after 1 h, pump off');
});

T.test('two_node_steady', () => {
  const p = M.defaults();
  const s = M.thermalSteady(p);
  const rates = M.thermalRates({ Tp: s.Tp, Tc: s.Tc }, p);
  T.close(Math.abs(rates.dTp) + Math.abs(rates.dTc), 0, 1e-9, 'K/s residual at steady state');
  const r = M.thermalRun(p, { hours: 12, dt: 2 });
  T.close(r.Tp[r.Tp.length - 1], s.Tp, 1e-4, 'C patient after 12 h vs steady');
  T.close(r.Tc[r.Tc.length - 1], s.Tc, 1e-4, 'C circuit after 12 h vs steady');
});

T.test('steady_sweep', () => {
  // The warmer controller has kinks at 36 and 37 C; the steady-state solver must converge across them.
  let worst = 0;
  for (let b = 30; b <= 40; b += 0.5) for (const w of [0, 1]) {
    const p = M.defaults(); p.bathC = b; p.warmerOn = w;
    const s = M.thermalSteady(p);
    const r = M.thermalRates({ Tp: s.Tp, Tc: s.Tc }, p);
    worst = Math.max(worst, Math.abs(r.dTp) + Math.abs(r.dTc));
  }
  T.close(worst, 0, 1e-9, 'K/s worst residual over bath 30-40 C, warmer on and off');
  const p = M.defaults(); p.bathC = 39;
  const s = M.thermalSteady(p), run = M.thermalRun(p, { hours: 12, dt: 2 });
  T.close(s.Tp, run.Tp[run.Tp.length - 1], 1e-3, 'C steady vs 12 h run at bath 39');
});

T.test('energy_conservation', () => {
  const p = M.defaults(); p.heOn = 0;
  const si = M.read(p).si;
  const r = M.thermalRun(p, { hours: 2, dt: 1 });
  let integral = 0;
  for (let i = 1; i < r.t.length; i++) {
    const a = r.W[i - 1], b = r.W[i];
    const net = w => w.met - w.env + w.warmer - w.room - w.gas + w.he;
    integral += 0.5 * (net(a) + net(b)) * (r.t[i] - r.t[i - 1]);
  }
  const stored = si.Cp * (r.Tp[r.Tp.length - 1] - r.Tp[0]) + si.Cc * (r.Tc[r.Tc.length - 1] - r.Tc[0]);
  T.close(stored, integral, 1e-3 * Math.abs(integral), 'J stored vs integrated net power');
});

T.test('rk4_order', () => {
  const p = M.defaults(); p.pumpFlowMlPerKgMin = 0; p.warmerOn = 0; p.gasToBloodRatio = 0; p.heOn = 0;
  const si = M.read(p).si;
  const Tinf = si.roomC + si.metabolicW / si.patientUA;
  const exact = t => Tinf + (37 - Tinf) * Math.exp(-si.patientUA * t / si.Cp);
  // Stiffen the problem so RK4 error is above round-off: small capacity.
  p.bodyCpJPerKgK = 2440; p.patientUA_WPerK = 2.0;
  const si2 = M.read(p).si;
  const Tinf2 = si2.roomC + si2.metabolicW / si2.patientUA;
  const ex2 = t => Tinf2 + (37 - Tinf2) * Math.exp(-si2.patientUA * t / si2.Cp);
  const err = dt => { const r = M.thermalRun(p, { hours: 2, dt }); return Math.abs(r.Tp[r.Tp.length - 1] - ex2(7200)); };
  const e48 = err(48), e24 = err(24);   // both divide 7200 s exactly
  const order = Math.log2(e48 / e24);
  T.ok(e48 > 1e-12, 'coarse error above round-off (e48=' + e48.toExponential(2) + ')');
  T.ok(order >= 3.5 && order <= 4.5, 'observed order ' + order.toFixed(2) + ' (e48=' + e48.toExponential(2) + ', e24=' + e24.toExponential(2) + ')');
  void exact;
});

T.test('pump_stopped', () => {
  const p = M.defaults(); p.pumpFlowMlPerKgMin = 0; p.warmerOn = 0;
  const r = M.thermalRates({ Tp: 37, Tc: 37 }, p);
  T.close(r.W.exch, 0, 0, 'W exchange with pump stopped');
  T.ok(Number.isFinite(r.dTp) && Number.isFinite(r.dTc), 'rates finite');
  T.ok(r.dTp < 0, 'patient cools without warmer (dTp=' + r.dTp.toExponential(2) + ')');
});

T.test('bath_clamped', () => {
  const p = M.defaults(); p.bathC = 45;
  const rd = M.read(p);
  T.ok(rd.clamped.includes('bathC'), 'bathC reported clamped');
  T.close(rd.si.bathC, 40, 0, 'C clamped to registry max');
});

T.test('mojoli_shape', () => {
  const rows = M.mojoliSweep(M.defaults());
  T.ok(rows.length === 36, '36 rows');
  let maxSpread = 0;
  for (const GF of [0, 5, 10]) for (const Ts of [36, 37, 38, 39]) {
    const v = rows.filter(r => r.GF === GF && r.Tset === Ts).map(r => r.heW);
    const mean = v.reduce((a, b) => a + b) / v.length;
    maxSpread = Math.max(maxSpread, (Math.max(...v) - Math.min(...v)) / mean);
  }
  T.ok(maxSpread < 0.01, 'spread over blood flow ' + (100 * maxSpread).toFixed(3) + ' %');
  const at = (GF, Ts) => rows.find(r => r.BF === 3 && r.GF === GF && r.Tset === Ts).heW;
  T.ok(at(5, 37) > at(0, 37) && at(10, 37) > at(5, 37), 'rises with gas flow');
  T.ok(at(5, 38) > at(5, 37) && at(5, 39) > at(5, 38), 'rises with set temperature');
  const all = rows.map(r => r.heW);
  const mean = all.reduce((a, b) => a + b) / all.length;
  console.log('    Mojoli comparison: model mean ' + mean.toFixed(1) + ' W, range ' + Math.min(...all).toFixed(1) +
    '-' + Math.max(...all).toFixed(1) + ' W; measured 58 +/- 12 W, range 37.5-90 W');
});

T.test('run_zero_hours', () => {
  const r = M.thermalRun(M.defaults(), { hours: 0, dt: 5 });
  T.ok(r.t.length === 1 && r.Tp[0] === 37, 'hours 0 gives the start point only, not a 2 h run');
});

T.test('warmer_band', () => {
  const p = M.defaults(), band = M.PARAMS.warmerBandK.value;
  T.ok(band > 0 && band < 1, 'proportional band ' + band + ' K in the registry');
  const si = M.read(p).si;
  T.close(M.thermalRates({ Tp: p.warmerSetC - band / 2, Tc: 36 }, si).W.warmer, p.warmerMaxW / 2, 1e-9, 'half power half a band below the set point');
  T.close(M.thermalRates({ Tp: p.warmerSetC - 2 * band, Tc: 36 }, si).W.warmer, p.warmerMaxW, 1e-9, 'full power two bands below');
  const st = M.thermalSteady(Object.assign({}, p, { warmerMaxW: 40 }));
  T.ok(st.Tp > p.warmerSetC - band && st.W.warmer < 40, 'with headroom (' + st.W.warmer.toFixed(1) + ' W of 40) the warmer holds the patient within a band of the set point (' + st.Tp.toFixed(2) + ' C)');
});

T.done();
