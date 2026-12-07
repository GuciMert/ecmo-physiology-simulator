'use strict';
// Runs the six experiments with the page's own engine and writes one CSV each to experiments/out/.
const fs = require('fs'), path = require('path');
const M = require('../model.js'), P = M.PARAMS;
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
function csv(name, header, rows) {
  fs.writeFileSync(path.join(OUT, name), header.join(',') + '\n' + rows.map(r => r.map(v => typeof v === 'number' ? +v.toPrecision(8) : v).join(',')).join('\n') + '\n');
  console.log(name + ': ' + rows.length + ' rows');
}
const p0 = M.defaults();
const si0 = M.read(p0).si;

// E1: thermal equilibrium with and without heat exchanger and warmer.
{
  const rows = [];
  for (const he of [1, 0]) for (const w of [1, 0]) {
    const p = Object.assign({}, p0, { heOn: he, warmerOn: w });
    const s = M.thermalSteady(p);
    rows.push([he, w, s.Tp, s.Tc, s.W.met, s.W.env, s.W.warmer, s.W.exch, s.W.room, s.W.gas, s.W.he]);
  }
  csv('e1_equilibrium.csv', ['heOn', 'warmerOn', 'Tp_C', 'Tc_C', 'met_W', 'patient_loss_W', 'warmer_W', 'exchange_W', 'circuit_room_loss_W', 'gas_loss_W', 'he_W'], rows);
}
// E2: cooling on battery with the bath off (and the warmer off), 60 min, from the steady state.
{
  const base = M.thermalSteady(p0);
  const rows = [];
  for (const w of [1, 0]) {
    const p = Object.assign({}, p0, { heOn: 0, warmerOn: w });
    const r = M.thermalRun(p, { hours: 1, dt: 1, s0: { Tp: base.Tp, Tc: base.Tc } });
    for (let i = 0; i < r.t.length; i += 60) rows.push([w, r.t[i] / 60, r.Tp[i], r.Tc[i]]);
  }
  csv('e2_battery.csv', ['warmerOn', 't_min', 'Tp_C', 'Tc_C'], rows);
}
// E3: sensitivity to room temperature and to the outer heat-transfer coefficient, one at a time.
{
  const rows = [];
  for (let T = 18; T <= 28; T += 1) { const s = M.thermalSteady(Object.assign({}, p0, { roomC: T })); rows.push(['roomC', T, s.Tp, s.Tc, s.W.he, s.W.room]); }
  for (let h = P.hExtWPerM2K.min; h <= P.hExtWPerM2K.max + 1e-9; h += 1) { const s = M.thermalSteady(Object.assign({}, p0, { hExtWPerM2K: h })); rows.push(['hExtWPerM2K', h, s.Tp, s.Tc, s.W.he, s.W.room]); }
  csv('e3_sensitivity.csv', ['input', 'value', 'Tp_C', 'Tc_C', 'he_W', 'circuit_room_loss_W'], rows);
}
// E4: arterial saturation against flow for the three cannula presets, with the limit flags.
{
  const rows = [];
  for (const [name, R] of [['avalon', 0.15], ['origen', 0.38], ['malpositioned', 0.42]]) {
    for (let f = 60; f <= 200; f += 5) {
      const p = Object.assign({}, p0, { recircFraction: R, pumpFlowMlPerKgMin: f });
      const o = M.oxygen(p), c = M.circuitPressures(p, M.read(p).si.Q * 6e4);
      rows.push([name, f, o.R, o.Qeff * 1000, o.Sa, o.Sv, o.DO2MlPerMin, c.drainMmHg, c.overSuction ? 1 : 0, c.overCannulaRange ? 1 : 0, o.capped ? 1 : 0]);
    }
  }
  csv('e4_saturation.csv', ['cannula', 'flow_mlkgmin', 'R', 'Qeff_mlmin', 'Sa', 'Sv', 'DO2_mlmin', 'drain_mmHg', 'overSuction', 'overCannulaRange', 'capped'], rows);
}
// E5: haematocrit and oxygen delivery against prime volume for both primes (mixing law, oxygen balance at the resulting haemoglobin).
{
  const rows = [], Vblood = p0.bloodVolumeMlPerKg * p0.massKg;
  for (const [name, hct] of [['crystalloid', 0], ['blood', 0.35]]) {
    for (let V = 50; V <= 400; V += 10) {
      const h = M.mixHct(p0.hctPatient, Vblood, hct, V), o = M.oxygen(p0, { hbGPerDl: h * p0.mchcGPerDl });
      rows.push([name, V, V / Vblood, h, h * p0.mchcGPerDl, o.Sa, o.DO2MlPerMin]);
    }
  }
  csv('e5_prime.csv', ['prime', 'Vprime_ml', 'ratio', 'hct', 'hb_gdl', 'Sa', 'DO2_mlmin'], rows);
}
// E6: time-step convergence of the thermal integrator and the uncertainty percentiles.
{
  const p = Object.assign({}, p0, { heOn: 0, warmerOn: 0 });
  const ref = M.thermalRun(p, { hours: 2, dt: 0.25 });
  const rows = [];
  const si = M.read(p).si;
  rows.push(['tau_circuit_s', 'Cc/(UA+mdot*c)', si.Cc / (si.UA.total + si.mdot * si.c), 0]);
  for (const dt of [120, 60, 30, 15, 8, 4, 2, 1]) {
    const r = M.thermalRun(p, { hours: 2, dt });
    const eTp = Math.abs(r.Tp[r.Tp.length - 1] - ref.Tp[ref.Tp.length - 1]), eTc = Math.abs(r.Tc[r.Tc.length - 1] - ref.Tc[ref.Tc.length - 1]);
    rows.push([Number.isFinite(eTp) && eTp < 1 ? 'dt_s' : 'dt_s_unstable', dt, eTp, eTc]);
  }
  const u = M.uncertainty(p0, 400, 1);
  for (const k of Object.keys(u.outputs)) { const o = u.outputs[k]; rows.push([k, 'p5', o.p5, 0]); rows.push([k, 'p50', o.p50, 0]); rows.push([k, 'p95', o.p95, 0]); }
  csv('e6_numerics.csv', ['quantity', 'key', 'value', 'value2'], rows);
}
