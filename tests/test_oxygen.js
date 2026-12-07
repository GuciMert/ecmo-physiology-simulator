'use strict';
const M = require('../model.js');
const T = require('./harness.js');

T.test('fick_identity', () => {
  const p = M.defaults(); p.ratedFlowLPerMin = 2.8; p.recircFraction = 0.3;
  const o = M.oxygen(p);
  T.ok(!o.rated && !o.capped && !o.deficit, 'uncapped case');
  T.close((o.Spre - o.Sv) / (o.Spost - o.Sv), o.R, 1e-9, 'R from saturations');
});

T.test('recirculation_per_kg', () => {
  const R = m => { const p = M.defaults(); p.massKg = m; return M.oxygen(p).R; };
  T.close(R(1.5), R(3), 1e-12, 'R at 1.5 kg equals R at 3 kg for the same mL/kg/min');
  T.close(R(6), R(3), 1e-12, 'R at 6 kg equals R at 3 kg for the same mL/kg/min');
});

T.test('mixing_identity_rated', () => {
  // Under the rated-flow cap the membrane cannot meet the demand (a deficit), and the
  // recirculated blood must carry the real outlet content, not the full-saturation one.
  const p = M.defaults(); p.massKg = 6; p.vo2MlPerKgMin = 9; p.ratedFlowLPerMin = 1.5; p.pumpFlowMlPerKgMin = 150; p.recircFraction = 0.05;
  const o = M.oxygen(p);
  T.ok(o.rated && o.deficit, 'rated case (rated ' + o.rated + ', deficit ' + o.deficit + ')');
  T.close(o.Cin, o.R * o.Cout + (1 - o.R) * o.Cv, 1e-12, 'mL/dL drainage content is the mix of recirculated outlet blood and venous blood');
  T.close(o.Q * 10 * (o.Cout - o.Cin), o.transferMlPerMin, 1e-9, 'mL O2/min added across the membrane equals the capped transfer');
  T.close(o.transferMlPerMin, p.ratedFlowLPerMin * 10 * (M.o2Content(p.outletSat, 100, 12) - M.o2Content(0.75, 40, 12)), 1e-9, 'transfer sits at the rated cap');
});

T.test('closed_form', () => {
  const p = M.defaults(); p.ratedFlowLPerMin = 2.8;
  const o = M.oxygen(p);
  T.close(o.Cv, M.oxygenClosedForm(p), 1e-9, 'mL/dL venous content, bisection vs closed form');
});

T.test('no_recirculation_full_support', () => {
  const p = M.defaults(); p.recircFraction = 0; p.lungFraction = 0;
  p.pumpFlowMlPerKgMin = p.cardiacOutputMlPerKgMin;
  const o = M.oxygen(p);
  T.close(o.Sa, 1.0, 1e-6, 'arterial saturation equals oxygenator outlet when all blood passes the circuit');
});

T.test('qeff_capped', () => {
  const p = M.defaults(); p.recircFraction = 0; p.pumpFlowMlPerKgMin = 3 * p.cardiacOutputMlPerKgMin;
  // pumpFlow is clamped by the registry max (260); set CO low instead so Q > CO
  p.cardiacOutputMlPerKgMin = 150; p.pumpFlowMlPerKgMin = 200;
  const o = M.oxygen(p);
  const si = M.read(p).si;
  T.close(o.Qeff, si.CO * 6e4, 1e-12, 'L/min effective flow capped at cardiac output');
  T.ok(o.Sa <= 1 && o.Sv <= 1, 'saturations at most 1');
  T.ok(o.capped === true, 'capped flag');
});

T.test('deficit', () => {
  const p = M.defaults(); p.vo2MlPerKgMin = 9; p.cardiacOutputMlPerKgMin = 150; p.hctPatient = 0.25; p.recircFraction = 0.6;
  const o = M.oxygen(p);
  T.ok(o.deficit === true, 'deficit flagged');
  for (const k of ['Sa', 'Sv', 'Spre', 'Spost', 'Ca', 'Cv', 'DO2MlPerMin', 'transferMlPerMin', 'Qeff'])
    T.ok(Number.isFinite(o[k]), k + ' finite (' + o[k] + ')');
});

T.test('pump_off', () => {
  const p = M.defaults(); p.pumpFlowMlPerKgMin = 0;
  const o = M.oxygen(p);
  T.close(o.transferMlPerMin, 0, 0, 'mL/min transfer with pump off');
  for (const k of ['Sa', 'Sv', 'Spre', 'Spost', 'Ca', 'Cv', 'DO2MlPerMin', 'R'])
    T.ok(Number.isFinite(o[k]), k + ' finite (' + o[k] + ')');
});

T.test('ra_mixing', () => {
  const p = M.defaults(); p.ratedFlowLPerMin = 2.8;
  const o = M.oxygen(p);
  const CO = M.read(p).si.CO * 6e4;
  T.close(o.Cpa, (o.Qeff * o.Cout + (CO - o.Qeff) * o.Cv) / CO, 1e-12, 'mL/dL pulmonary artery content is the flow-weighted mix');
  p.lungFraction = 1;
  T.close(M.oxygen(p).Sa, 0.98, 1e-9, 'arterial saturation with a normal lung');
});

T.test('default_saturation_printed', () => {
  for (const [name, R] of [['Avalon correct', 0.15], ['Origen correct', 0.38], ['Origen malpositioned', 0.42]]) {
    const p = M.defaults(); p.recircFraction = R;
    const o = M.oxygen(p);
    console.log('    ' + name + ': R=' + o.R.toFixed(2) + ' Sa=' + (100 * o.Sa).toFixed(1) + ' % Sv=' + (100 * o.Sv).toFixed(1) +
      ' % DO2=' + o.DO2MlPerMin.toFixed(1) + ' mL/min' + (o.deficit ? ' DEFICIT' : ''));
  }
  T.ok(true, 'printed');
});

T.done();
