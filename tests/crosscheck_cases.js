'use strict';
// Writes the parameter sets and the engine's results that tests/crosscheck.py recomputes independently.
const fs = require('fs'), path = require('path');
const M = require('../model.js');
const P = M.PARAMS;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sets = [{ name: 'defaults', p: M.defaults() }];
for (const sc of M.SCENARIOS) sets.push({ name: sc.id, p: M.applyScenario(M.defaults(), sc) });
sets.push({ name: 'rated', p: Object.assign(M.defaults(), { massKg: 6, vo2MlPerKgMin: 9, ratedFlowLPerMin: 1.5, pumpFlowMlPerKgMin: 150, recircFraction: 0.05 }) });
const rnd = mulberry32(7);
const sampled = ['massKg', 'bloodVolumeMlPerKg', 'cardiacOutputMlPerKgMin', 'vo2MlPerKgMin', 'metabolicKcalPerKgDay', 'bodyCpJPerKgK',
  'patientUA_WPerK', 'roomC', 'gasToBloodRatio', 'pumpFlowMlPerKgMin', 'tubingLengthM', 'oxygenatorPrimeMl', 'hExtWPerM2K',
  'heEffectiveness', 'bathC', 'primeC', 'primeHct', 'recircFraction', 'hctPatient', 'lungFraction', 'warmerOn', 'heOn'];
for (let i = 0; i < 5; i++) {
  const p = M.defaults();
  for (const k of sampled) { const v = P[k].min + (P[k].max - P[k].min) * rnd(); p[k] = (k === 'warmerOn' || k === 'heOn') ? Math.round(v) : v; }
  sets.push({ name: 'random' + (i + 1), p });
}
const cases = sets.map(({ name, p }) => {
  const si = M.read(p).si;
  const r = M.thermalRun(p, { hours: 2, dt: 1 });
  const idx = []; for (let t = 0; t <= 7200; t += 600) idx.push(t);
  const o = M.oxygen(p), pr = M.prime(p);
  return { name, p, si: { Cp: si.Cp, Cc: si.Cc, mdot: si.mdot, GF: si.GF, UA: si.UA.total, metabolicW: si.metabolicW, VprimeMl: si.primeMl.total },
    thermal: { t: idx, Tp: idx.map(t => r.Tp[t]), Tc: idx.map(t => r.Tc[t]) },
    oxygen: { Sa: o.Sa, Sv: o.Sv, Cv: o.Cv, R: o.R, Qeff: o.Qeff, deficit: o.deficit, rated: o.rated },
    prime: { hct: pr.hct, VprimeMl: pr.VprimeMl } };
});
fs.writeFileSync(path.join(__dirname, 'crosscheck_cases.json'), JSON.stringify(cases, null, 1));
console.log('crosscheck_cases.json: ' + cases.length + ' cases');
